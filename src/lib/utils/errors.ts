import { DICTIONARIES, getActiveLanguage } from '#lib/i18n/dictionaries.ts';
import type { SupportedLanguage } from '#lib/types/settings.ts';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PREFIX_KEYS = Object.keys(DICTIONARIES.en.errors.prefixes);
const PREFIX_PATTERN = new RegExp(`^(${PREFIX_KEYS.map(escapeRegex).join('|')}): (.+)$`);
const INVALID_HOTKEY_PATTERN = /^invalid hotkey `([^`]+)`: (.+)$/;
const HOTKEY_REGISTER_PATTERN = /^hotkey `([^`]+)` could not be registered: (.+)$/;
const WINDOWS_HELLO_PATTERN = /^Windows Hello verification failed \((.+)\)$/;

export function translateErrorMessage(message: string, lang: SupportedLanguage): string {
  const { errors } = DICTIONARIES[lang];
  const exact = (errors.exact as Record<string, string>)[message];
  if (exact) return exact;

  const prefixMatch = PREFIX_PATTERN.exec(message);
  if (prefixMatch) {
    const [, prefix, rest] = prefixMatch;
    const translatedPrefix = (errors.prefixes as Record<string, string>)[prefix] ?? prefix;
    return `${translatedPrefix}: ${translateErrorMessage(rest, lang)}`;
  }

  let match = INVALID_HOTKEY_PATTERN.exec(message);
  if (match) return errors.invalidHotkey(match[1], match[2]);

  match = HOTKEY_REGISTER_PATTERN.exec(message);
  if (match) return errors.hotkeyRegisterFailed(match[1], match[2]);

  match = WINDOWS_HELLO_PATTERN.exec(message);
  if (match) return errors.windowsHelloFailed(match[1]);

  return message;
}

/** Unlocalized error string; use when matching protocol sentinels like `Clipsa is locked`. */
export function rawErrorMessage(err: unknown): string {
  if (typeof err === 'string') return err || 'Unknown error';
  if (err instanceof Error) return err.message || err.name;
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  try {
    return JSON.stringify(err) ?? 'Unknown error';
  } catch {
    return String(err);
  }
}

/**
 * Human-readable message for anything a promise can reject with.
 * Tauri commands reject with plain strings, plugins/JS code with `Error`s.
 */
export function errorMessage(err: unknown, lang: SupportedLanguage = getActiveLanguage()): string {
  return translateErrorMessage(rawErrorMessage(err), lang);
}
