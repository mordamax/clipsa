import { derived } from 'svelte/store';
import { buildInfo } from '#lib/stores/build.ts';
import { settings } from '#lib/stores/settings.ts';
import {
  DICTIONARIES,
  SUPPORTED_LANGUAGES,
  localeTag,
  messagesFor,
  resolveLanguage,
  setActiveLanguage,
  type Messages
} from './dictionaries.ts';

export { SUPPORTED_LANGUAGES, localeTag, messagesFor, resolveLanguage, type Messages };

export const language = derived([settings, buildInfo], ([$settings, $buildInfo]) =>
  resolveLanguage($settings.language, $buildInfo.system_language)
);

language.subscribe(setActiveLanguage);

export const t = derived(language, ($lang) => DICTIONARIES[$lang]);
