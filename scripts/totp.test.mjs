import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateTotp, parseOtpUri } from './totp.mjs';

// The keys of RFC 6238, appendix B ("1234567890" repeated to 20, 32 and 64 bytes), in base32.
const SECRETS = {
  SHA1: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
  SHA256: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA====',
  SHA512:
    'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA='
};

const uri = ({ type = 'totp', secret = SECRETS.SHA1, algorithm = 'SHA1', digits = 8, period = 30 } = {}) =>
  `otpauth://${type}/SimplySign:me%40example.com?secret=${secret}&issuer=Certum&algorithm=${algorithm}&digits=${digits}&period=${period}`;

for (const [seconds, algorithm, code] of [
  [59, 'SHA1', '94287082'],
  [59, 'SHA256', '46119246'],
  [59, 'SHA512', '90693936'],
  [1111111109, 'SHA1', '07081804'],
  [20000000000, 'SHA256', '77737706']
]) {
  test(`RFC 6238 code for ${algorithm} at ${seconds}`, () => {
    assert.equal(generateTotp(parseOtpUri(uri({ algorithm, secret: SECRETS[algorithm] })), seconds), code);
  });
}

test('digits, period and a lower-case secret are used', () => {
  const otp = parseOtpUri(uri({ secret: SECRETS.SHA1.toLowerCase(), digits: 6, period: 60 }));
  assert.equal(generateTotp(otp, 119), '287082');
});

test('every base32 character is decoded', () => {
  const { key } = parseOtpUri(uri({ secret: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567' }));
  assert.equal(key.toString('hex'), '00443214c74254b635cf84653a56d7c675be77df');
});

test('6 digits and 30 seconds are the defaults', () => {
  const otp = parseOtpUri(`otpauth://totp/SimplySign?secret=${SECRETS.SHA1}&algorithm=SHA1`);
  assert.equal(generateTotp(otp, 59), '287082');
});

for (const [name, value, message] of [
  ['an empty value', '', 'CERTUM_OTP_URI is not an otpauth://totp/ URI'],
  ['a bare secret', SECRETS.SHA1, 'CERTUM_OTP_URI is not an otpauth://totp/ URI'],
  ['a counter-based URI', uri({ type: 'hotp' }), 'CERTUM_OTP_URI is not an otpauth://totp/ URI'],
  ['an invalid secret', uri({ secret: 'GEZDGNB1' }), 'CERTUM_OTP_URI has no valid secret'],
  ['a URI cut off at the first &', uri().split('&')[0], 'CERTUM_OTP_URI has no valid algorithm'],
  ['an unknown algorithm', uri({ algorithm: 'MD5' }), 'CERTUM_OTP_URI has no valid algorithm'],
  ['a wrong digit count', uri({ digits: 'abc' }), 'CERTUM_OTP_URI has no valid digits'],
  ['a zero period', uri({ period: 0 }), 'CERTUM_OTP_URI has no valid period']
]) {
  test(`${name} is rejected`, () => {
    assert.throws(() => parseOtpUri(value), { message });
  });
}
