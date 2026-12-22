# Authenticode-signs one file with the Certum cloud certificate; Tauri runs it
# for every file it signs (bundle.windows.signCommand, set by release.yml).
# The private key is in Certum's HSM. Once SimplySign Desktop is logged in, it
# adds the certificate to CurrentUser\My, where signtool finds it.
#
# Environment: CERTUM_USERNAME, CERTUM_OTP_URI (the otpauth:// URI behind the
# SimplySign enrolment QR code), CERTUM_CERTIFICATE_SHA1 (thumbprint, hex only).

param(
    [Parameter(Mandatory)][string]$File
)

$ErrorActionPreference = 'Stop'

function Get-Totp([string]$OtpUri) {
    $query = @{}
    foreach ($pair in ([Uri]$OtpUri).Query.TrimStart('?') -split '&') {
        $name, $value = $pair -split '=', 2
        $query[$name.ToLowerInvariant()] = [Uri]::UnescapeDataString($value)
    }
    if (-not $query.secret) { throw 'CERTUM_OTP_URI has no secret= parameter' }
    $digits = if ($query.digits) { [int]$query.digits } else { 6 }
    $period = if ($query.period) { [int]$query.period } else { 30 }
    $algorithm = if ($query.algorithm) { $query.algorithm.ToUpperInvariant() } else { 'SHA1' }

    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
    $key = [Collections.Generic.List[byte]]::new()
    $buffer = 0; $bits = 0
    foreach ($char in $query.secret.TrimEnd('=').ToUpperInvariant().ToCharArray()) {
        $value = $alphabet.IndexOf($char)
        if ($value -lt 0) { throw "CERTUM_OTP_URI secret has an invalid base32 character '$char'" }
        $buffer = (($buffer -shl 5) -bor $value) -band 0xFFFF
        $bits += 5
        if ($bits -ge 8) { $bits -= 8; $key.Add([byte](($buffer -shr $bits) -band 0xFF)) }
    }

    # A code about to expire may be checked against the next time step.
    $seconds = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    if ($period - ($seconds % $period) -lt 5) {
        Start-Sleep -Seconds ($period - ($seconds % $period) + 1)
        $seconds = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    }
    $counter = [BitConverter]::GetBytes([long][Math]::Floor($seconds / $period))
    if ([BitConverter]::IsLittleEndian) { [Array]::Reverse($counter) }

    $hmac = switch ($algorithm) {
        'SHA1' { [Security.Cryptography.HMACSHA1]::new($key.ToArray()) }
        'SHA256' { [Security.Cryptography.HMACSHA256]::new($key.ToArray()) }
        'SHA512' { [Security.Cryptography.HMACSHA512]::new($key.ToArray()) }
        default { throw "CERTUM_OTP_URI uses the unsupported algorithm $algorithm" }
    }
    $hash = $hmac.ComputeHash($counter)
    $offset = $hash[-1] -band 0x0F
    $word = [byte[]]$hash[$offset..($offset + 3)]
    if ([BitConverter]::IsLittleEndian) { [Array]::Reverse($word) }
    $code = [BitConverter]::ToInt32($word, 0) -band 0x7FFFFFFF
    return ($code % [int][Math]::Pow(10, $digits)).ToString().PadLeft($digits, '0')
}

# The Cert: drive caches the store within a process; a new X509Store lists
# the certificate as soon as SimplySign adds it.
function Test-StoreCertificate([string]$Thumbprint) {
    $store = [Security.Cryptography.X509Certificates.X509Store]::new('My', 'CurrentUser')
    $store.Open('ReadOnly')
    try { return [bool]($store.Certificates | Where-Object Thumbprint -eq $Thumbprint) }
    finally { $store.Close() }
}

$thumbprint = "$env:CERTUM_CERTIFICATE_SHA1"
$username = "$env:CERTUM_USERNAME".Trim()
$otpUri = "$env:CERTUM_OTP_URI".Trim()
if (-not $thumbprint -or -not $username -or -not $otpUri) {
    throw 'CERTUM_USERNAME, CERTUM_OTP_URI or CERTUM_CERTIFICATE_SHA1 is empty'
}

if (-not (Test-StoreCertificate $thumbprint)) {
    # /autologin is undocumented; it takes the account and the code as the next
    # two arguments (found by https://github.com/learn-more/certum-signing).
    $simplySign = Join-Path $env:ProgramFiles 'Certum\SimplySign Desktop\SimplySignDesktop.exe'
    $process = Start-Process $simplySign -ArgumentList '/autologin', $username, (Get-Totp $otpUri) -PassThru
    $deadline = (Get-Date).AddSeconds(90)
    while (-not (Test-StoreCertificate $thumbprint)) {
        if ($process.HasExited) { throw 'SimplySign Desktop exited during login: wrong account name or one-time code' }
        if ((Get-Date) -gt $deadline) { throw "certificate $thumbprint didn't appear after logging in to SimplySign" }
        Start-Sleep -Seconds 3
    }
}

$signtool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\signtool.exe" |
    Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
if (-not $signtool) { throw 'signtool.exe not found in the Windows SDK' }

& $signtool.FullName sign /sha1 $thumbprint /fd sha256 /tr http://time.certum.pl /td sha256 /d Clipsa /du https://clipsa.dev $File
if ($LASTEXITCODE -ne 0) { throw "signtool couldn't sign $File" }
