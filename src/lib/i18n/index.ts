import { derived, get } from 'svelte/store';
import { settings } from '#lib/stores/settings.ts';
import type { Language } from '#lib/types/settings.ts';
import { en, type Messages } from './en.ts';
import { uk } from './uk.ts';

export type { Messages };

const DICTIONARIES: Record<Language, Messages> = { en, uk };

export const language = derived(settings, ($settings) => $settings.language);
export const t = derived(language, ($lang) => DICTIONARIES[$lang] ?? en);

export function messagesFor(lang: Language = get(settings).language): Messages {
  return DICTIONARIES[lang] ?? en;
}

export function localeTag(lang: Language = get(settings).language): string {
  return lang === 'uk' ? 'uk-UA' : 'en-US';
}
