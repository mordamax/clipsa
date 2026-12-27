import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOtpUri, totp } from './totp.mjs';

// The keys of RFC 6238, appendix B ("1234567890" repeated to 20, 32 and 64 bytes), in base32.
const SECRETS = {
  SHA1: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
  SHA256: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA====',
  SHA512:
    'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA='
};

for (const [seconds, algorithm, code] of [
  [59, 'SHA1', '94287082'],
  [59, 'SHA256', '46119246'],
  [59, 'SHA512', '90693936'],
  [1111111109, 'SHA1', '07081804'],
  [20000000000, 'SHA256', '77737706']
]) {
  test(`RFC 6238 code for ${algorithm} at ${seconds}`, () => {
    const otp = parseOtpUri(`otpauth://totp/SimplySign:me%40example.com?secret=${SECRETS[algorithm]}&issuer=Certum&algorithm=${algorithm}&digits=8&period=30`);
    assert.equal(totp(otp, seconds), code);
  });
}

test('a URI with only a secret uses SHA-1, 6 digits and 30 seconds', () => {
  const otp = parseOtpUri(`otpauth://totp/SimplySign?secret=${SECRETS.SHA1.toLowerCase()}`);
  assert.equal(totp(otp, 59), '287082');
  assert.equal(totp(otp, 1111111109), '081804');
});

test('the period in the URI is used', () => {
  const otp = parseOtpUri(`otpauth://totp/SimplySign?secret=${SECRETS.SHA1}&digits=8&period=60`);
  assert.equal(totp(otp, 119), '94287082');
});

for (const [uri, message] of [
  ['', 'CERTUM_OTP_URI is not a URI'],
  ['GEZDGNBV', 'CERTUM_OTP_URI is not a URI'],
  ['otpauth://totp/SimplySign?issuer=Certum', 'CERTUM_OTP_URI has no valid base32 secret'],
  ['otpauth://totp/SimplySign?secret=GEZDGNB1', 'CERTUM_OTP_URI has no valid base32 secret']
]) {
  test(`"${uri}" is rejected without quoting it`, () => {
    assert.throws(() => parseOtpUri(uri), { message });
  });
}
