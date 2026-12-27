# Logs in to Certum's cloud signing service, which adds the code signing
# certificate to CurrentUser\My, and outputs the Tauri arguments to sign with it.
#
# Environment: CERTUM_USERNAME, CERTUM_OTP_URI (the otpauth:// URI behind the
# SimplySign enrolment QR code), CERTUM_CERTIFICATE_SHA1.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$username = "$env:CERTUM_USERNAME".Trim()
if (-not $username) { throw 'CERTUM_USERNAME is empty' }
$thumbprint = ($env:CERTUM_CERTIFICATE_SHA1 -replace '[^0-9A-Fa-f]').ToUpperInvariant()

$version = '9.4.5.95'
$msi = Join-Path $env:RUNNER_TEMP 'SimplySignDesktop.msi'
Invoke-WebRequest "https://files.certum.eu/software/SimplySignDesktop/Windows/$version/SimplySignDesktop-$version-64-bit-en.msi" -OutFile $msi
if ((Get-FileHash $msi -Algorithm SHA256).Hash -ne '6309E8B46F1F4E786288E777AEF515A2C30D885165B71A21191E9941BADEBD6B') {
    throw "SimplySign Desktop $version doesn't match the pinned SHA-256"
}
$msiexec = Start-Process msiexec.exe -ArgumentList '/i', "`"$msi`"", '/quiet', '/norestart' -Wait -PassThru
if ($msiexec.ExitCode -notin 0, 3010) { throw "SimplySign Desktop installation failed ($($msiexec.ExitCode))" }

# The certificate and the PIN remain available for the whole session, without dialogs.
$settings = 'HKCU:\Software\Certum\SimplySign'
New-Item $settings -Force | Out-Null
@{ Autostart = 0; RememberLastUserName = 0; UnregisterCertificatesOnDisconnect = 0; RememberPINinCSP = 1; ForgetPINinCSPonDisconnect = 1 }.GetEnumerator() |
    ForEach-Object { Set-ItemProperty $settings -Name $_.Key -Value $_.Value -Type DWord }

$code = node "$PSScriptRoot/totp.mjs"
if ($LASTEXITCODE -ne 0) { throw 'No one-time code for the SimplySign login' }
# SimplySign Desktop runs until the job ends, and other processes can read its environment.
Remove-Item Env:CERTUM_OTP_URI

# /autologin is undocumented; it takes the account and the code as the next two
# arguments (found by https://github.com/learn-more/certum-signing).
$simplySign = Join-Path $env:ProgramFiles 'Certum\SimplySign Desktop\SimplySignDesktop.exe'
$process = Start-Process $simplySign -ArgumentList '/autologin', $username, $code -PassThru

# The Cert: drive caches the store within a process; a new X509Store lists the
# certificate as soon as SimplySign adds it.
function Test-StoreCertificate {
    $store = [Security.Cryptography.X509Certificates.X509Store]::new('My', 'CurrentUser')
    $store.Open('ReadOnly')
    try { return [bool]($store.Certificates | Where-Object Thumbprint -eq $thumbprint) }
    finally { $store.Close() }
}

$deadline = (Get-Date).AddSeconds(90)
while (-not (Test-StoreCertificate)) {
    if ($process.HasExited) { throw 'SimplySign Desktop exited during login: wrong account name or one-time code' }
    if ((Get-Date) -gt $deadline) { throw "Certificate $thumbprint didn't appear after logging in to SimplySign" }
    Start-Sleep -Seconds 3
}

$config = Join-Path $env:RUNNER_TEMP 'tauri.windows-signing.conf.json'
@{ bundle = @{ windows = @{
    certificateThumbprint = $thumbprint
    timestampUrl = 'http://time.certum.pl'
    tsp = $true
} } } | ConvertTo-Json -Depth 4 | Set-Content $config
"thumbprint=$thumbprint" >> $env:GITHUB_OUTPUT
"args=--config $config" >> $env:GITHUB_OUTPUT
