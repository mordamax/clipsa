#!/usr/bin/env node
// Checks that frontend and backend i18n definitions stay aligned, translations
// don't quietly leave English text behind, error keys still exist in Rust, and
// plural helpers match Intl.PluralRules.
//
//   node scripts/check-i18n.mjs

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/lib/i18n/en.ts';
import { pluralUk, uk } from '../src/lib/i18n/uk.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

const ALLOW_SAME_AS_ENGLISH = new Set([
  'Clipsa',
  'OK',
  'Tab',
  'Esc',
  'Enter',
  'Escape',
  'Shift Enter',
  'Touch ID',
  'GitHub',
  'Mac App Store',
  ').'
]);

const ALLOW_SAME_FUNCTION_PATHS = new Set([
  'snippetEditor.enterLabel',
  'picker.modCLabel'
]);

const LANGUAGES = {
  uk: { dict: uk, locale: 'uk', plural: (n) => pluralUk(n, 'one', 'few', 'many') }
};

function read(relPath) {
  return readFileSync(join(ROOT, relPath), 'utf8');
}

function collectRustSources(dir) {
  let combined = '';
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) combined += collectRustSources(full);
    else if (entry.name.endsWith('.rs')) combined += `\n${readFileSync(full, 'utf8')}`;
  }
  return combined;
}

function parseRustEnum(source, enumName) {
  const match = source.match(new RegExp(`pub enum ${enumName}\\s*\\{([\\s\\S]*?)\\}`));
  if (!match) {
    errors.push(`Could not find Rust enum ${enumName}`);
    return [];
  }
  return match[1]
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, '').trim())
    .filter((line) => line && !line.startsWith('#['))
    .map((line) => line.replace(/,$/, '').trim().toLowerCase())
    .filter(Boolean);
}

function parseTsUnion(source, typeName) {
  const match = source.match(new RegExp(`export type ${typeName}\\s*=\\s*([^;]+);`));
  if (!match) {
    errors.push(`Could not find TypeScript union ${typeName}`);
    return [];
  }
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

// 1. Rust Language / ResolvedLanguage enums match TS unions & dictionaries.
const rustSettings = read('src-tauri/src/settings.rs');
const rustI18n = read('src-tauri/src/i18n.rs');
const tsSettings = read('src/lib/types/settings.ts');
const tsDicts = read('src/lib/i18n/dictionaries.ts');

const rustLangs = parseRustEnum(rustSettings, 'Language').sort();
const rustResolved = parseRustEnum(rustI18n, 'ResolvedLanguage').sort();
const tsSupported = parseTsUnion(tsSettings, 'SupportedLanguage').sort();
const tsLangHasSystem = /export type Language\s*=\s*'system'\s*\|\s*SupportedLanguage/.test(tsSettings);
const tsLangs = (tsLangHasSystem ? ['system', ...tsSupported] : parseTsUnion(tsSettings, 'Language')).sort();

if (JSON.stringify(rustLangs) !== JSON.stringify(tsLangs)) {
  errors.push(`Rust Language (${rustLangs.join(', ')}) does not match TS Language (${tsLangs.join(', ')})`);
}
if (JSON.stringify(rustResolved) !== JSON.stringify(tsSupported)) {
  errors.push(
    `Rust ResolvedLanguage (${rustResolved.join(', ')}) does not match TS SupportedLanguage (${tsSupported.join(', ')})`
  );
}
const dictKeysMatch = tsDicts.match(/DICTIONARIES\s*:\s*Record<SupportedLanguage,\s*Messages>\s*=\s*\{([^}]+)\}/);
const dictKeys = dictKeysMatch
  ? dictKeysMatch[1]
      .split(',')
      .map((s) => s.trim().split(':')[0].trim())
      .filter(Boolean)
      .sort()
  : [];
if (JSON.stringify(dictKeys) !== JSON.stringify(tsSupported)) {
  errors.push(`DICTIONARIES keys (${dictKeys.join(', ')}) do not match SupportedLanguage (${tsSupported.join(', ')})`);
}
for (const lang of tsSupported) {
  if (lang !== 'en' && !LANGUAGES[lang]) {
    errors.push(`check-i18n.mjs does not register non-English language "${lang}"`);
  }
}

// 2. Error keys & prefixes in en.errors still appear in src-tauri/src (or errors.ts for Unknown error).
const rustAll = collectRustSources(join(ROOT, 'src-tauri', 'src'));
const errorsTs = read('src/lib/utils/errors.ts');
for (const key of Object.keys(en.errors.exact)) {
  if (key === 'Unknown error') {
    if (!errorsTs.includes("'Unknown error'")) errors.push(`Error key "${key}" missing in errors.ts`);
    continue;
  }
  if (!rustAll.includes(key)) {
    errors.push(`Error key "${key}" does not appear anywhere in src-tauri/src`);
  }
}
for (const prefix of Object.keys(en.errors.prefixes)) {
  if (!rustAll.includes(`${prefix}: `)) {
    errors.push(`Error prefix "${prefix}: " does not appear anywhere in src-tauri/src`);
  }
}

// 3. No untranslated strings left in non-English dictionaries.
function checkTranslated(enNode, trNode, lang, path = '') {
  if (typeof enNode === 'string') {
    if (typeof trNode !== 'string' || !trNode.trim()) {
      errors.push(`${lang}.${path}: missing or empty translation`);
    } else if (trNode === enNode && !ALLOW_SAME_AS_ENGLISH.has(enNode)) {
      errors.push(`${lang}.${path}: untranslated string "${enNode}"`);
    }
    return;
  }
  if (typeof enNode === 'function') {
    if (typeof trNode !== 'function') {
      errors.push(`${lang}.${path}: expected function`);
      return;
    }
    const sampleArgs =
      enNode.length === 0 ? [] : enNode.length === 1 ? [5] : [5, 'detail'];
    const enOut = enNode(...sampleArgs);
    const trOut = trNode(...sampleArgs);
    if (typeof enOut === 'string' && enOut === trOut && !ALLOW_SAME_FUNCTION_PATHS.has(path)) {
      errors.push(`${lang}.${path}: function output matches English ("${enOut}")`);
    }
    return;
  }
  if (Array.isArray(enNode)) {
    if (!Array.isArray(trNode) || trNode.length !== enNode.length) {
      errors.push(`${lang}.${path}: array length mismatch`);
      return;
    }
    enNode.forEach((item, idx) => checkTranslated(item, trNode[idx], lang, `${path}[${idx}]`));
    return;
  }
  if (enNode && typeof enNode === 'object') {
    for (const key of Object.keys(enNode)) {
      if (path === '' && key === 'meta') continue;
      checkTranslated(enNode[key], trNode?.[key], lang, path ? `${path}.${key}` : key);
    }
  }
}

for (const [lang, { dict, locale, plural }] of Object.entries(LANGUAGES)) {
  checkTranslated(en, dict, lang);

  // 4. Plural helper matches Intl.PluralRules for n = 0..200.
  const rules = new Intl.PluralRules(locale);
  for (let n = 0; n <= 200; n++) {
    const got = plural(n);
    const expected = rules.select(n);
    if (got !== expected) {
      errors.push(`${lang} plural(${n}) returned "${got}", expected "${expected}"`);
      break;
    }
  }
}

if (errors.length) {
  for (const error of errors) console.error(`::error::${error}`);
  process.exit(1);
}
console.log(`i18n check passed (${tsSupported.join(', ')}; ${Object.keys(en.errors.exact).length} error keys).`);
