#!/usr/bin/env node
// Prints the current one-time code of the otpauth:// URI in CERTUM_OTP_URI.

import { createHmac } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** The key and settings of an otpauth://totp/ URI. The URI is a secret, so errors don't quote it. */
export function parseOtpUri(uri) {
  if (!URL.canParse(uri)) throw new Error('CERTUM_OTP_URI is not a URI');
  const query = new URL(uri).searchParams;
  const secret = (query.get('secret') ?? '').replace(/=+$/, '').toUpperCase();
  if (!/^[A-Z2-7]{2,}$/.test(secret)) throw new Error('CERTUM_OTP_URI has no valid base32 secret');
  const bits = [...secret].map((char) => BASE32.indexOf(char).toString(2).padStart(5, '0')).join('');
  return {
    key: Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2))),
    algorithm: query.get('algorithm') ?? 'SHA1',
    digits: Number(query.get('digits') ?? 6),
    period: Number(query.get('period') ?? 30)
  };
}

/** The RFC 6238 one-time code at `seconds` since the epoch. */
export function totp({ key, algorithm, digits, period }, seconds) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(seconds / period)));
  const digest = createHmac(algorithm, key).update(counter).digest();
  const number = digest.readUInt32BE(digest.at(-1) & 0x0f) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, '0');
}

if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const otp = parseOtpUri((process.env.CERTUM_OTP_URI ?? '').trim());
    // The login takes a few seconds, so a code about to expire could be rejected.
    const remaining = otp.period - ((Date.now() / 1000) % otp.period);
    if (remaining < 10) await sleep(remaining * 1000 + 100);
    console.log(totp(otp, Date.now() / 1000));
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
