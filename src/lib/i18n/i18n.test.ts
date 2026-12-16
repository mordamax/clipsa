import { describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  localeTag,
  resolveLanguage
} from './dictionaries.ts';
import { en } from './en.ts';
import { pluralUk, uk } from './uk.ts';
import { formatBytes, formatNumber } from '#lib/utils/format.ts';

describe('pluralUk', () => {
  it('matches Intl.PluralRules("uk") for n = 0..200', () => {
    const rules = new Intl.PluralRules('uk');
    for (let n = 0; n <= 200; n++) {
      const actual = pluralUk(n, 'one', 'few', 'many');
      expect(actual, `n=${n}`).toBe(rules.select(n));
    }
  });
});

describe('count messages and locale formatting', () => {
  it('keeps system locale (undefined) for English and uk-UA for Ukrainian', () => {
    expect(localeTag('en')).toBeUndefined();
    expect(localeTag('uk')).toBe('uk-UA');
  });

  it('formats 1000+ item counts without duplicating digits', () => {
    const label = `${formatNumber(1234, 'uk')} ${uk.common.itemsNoun(1234)}`;
    expect(label).toBe(`${(1234).toLocaleString('uk-UA')} елементи`);
    expect(label).not.toContain('234 234');

    const thousand = `${formatNumber(1000, 'uk')} ${uk.common.itemsNoun(1000)}`;
    expect(thousand).toBe(`${(1000).toLocaleString('uk-UA')} елементів`);

    expect(`${formatNumber(1, 'en')} ${en.common.itemsNoun(1)}`).toBe('1 item');
    expect(`${formatNumber(2, 'en')} ${en.common.itemsNoun(2)}`).toBe('2 items');
  });

  it('uses localized byte units from dictionary metadata', () => {
    expect(formatBytes(512, 'en')).toBe('512 B');
    expect(formatBytes(512, 'uk')).toBe('512 Б');
    expect(formatBytes(2048, 'uk')).toBe('2.0 КБ');
  });

  it('resolves system language setting', () => {
    expect(resolveLanguage('system', 'uk')).toBe('uk');
    expect(resolveLanguage('system', 'en')).toBe('en');
    expect(resolveLanguage('en', 'uk')).toBe('en');
    expect(resolveLanguage('uk', 'en')).toBe('uk');
    expect(Object.keys(DICTIONARIES).sort()).toEqual(['en', 'uk']);
  });
});
