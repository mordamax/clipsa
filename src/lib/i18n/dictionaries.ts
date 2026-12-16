import type { Language, SupportedLanguage } from '#lib/types/settings.ts';
import { en, type Messages } from './en.ts';
import { uk } from './uk.ts';

export type { Messages };

export const DICTIONARIES: Record<SupportedLanguage, Messages> = { uk, en };

export const SUPPORTED_LANGUAGES: [SupportedLanguage, string][] = (
  Object.keys(DICTIONARIES) as SupportedLanguage[]
).map((code) => [code, DICTIONARIES[code].meta.nativeName]);

export function detectBrowserLanguage(): SupportedLanguage {
  if (typeof navigator === 'undefined') return 'en';
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    const primary = tag?.split(/[-_]/)[0]?.toLowerCase();
    if (primary && primary in DICTIONARIES) return primary as SupportedLanguage;
  }
  return 'en';
}

export function resolveLanguage(
  setting: Language,
  systemLang: SupportedLanguage = detectBrowserLanguage()
): SupportedLanguage {
  return setting === 'system' ? systemLang : setting;
}

let currentLanguage: SupportedLanguage = detectBrowserLanguage();

export function getActiveLanguage(): SupportedLanguage {
  return currentLanguage;
}

export function setActiveLanguage(lang: SupportedLanguage): void {
  currentLanguage = lang;
}

export function messagesFor(lang: SupportedLanguage): Messages {
  return DICTIONARIES[lang];
}

export function localeTag(lang: SupportedLanguage): string | undefined {
  return DICTIONARIES[lang].meta.locale;
}
