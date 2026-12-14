import type { Language } from '#lib/types/settings.ts';

const UK_EXACT_ERRORS: Record<string, string> = {
  'Unknown error': 'Невідома помилка',
  'This item no longer exists': 'Цей елемент більше не існує',
  'This item no longer exists.': 'Цей елемент більше не існує.',
  "Images can't be pasted as plain text": 'Зображення не можна вставити як простий текст',
  'A snippet needs some text': 'Фрагмент має містити текст',
  'Only text items can be edited': 'Можна редагувати лише текстові елементи',
  "The text can't be empty": 'Текст не може бути порожнім',
  "Your history isn't open yet: Clipsa is waiting for its encryption key.":
    'Історію ще не відкрито: Clipsa очікує на ключ шифрування.',
  'The keychain is locked until the Mac is unlocked':
    'В’язка ключів заблокована, доки Mac не розблоковано',
  'Pasting into other apps is not available in the App Store edition. Copy the item and press ⌘V.':
    'Вставка в інші програми недоступна у версії з App Store. Скопіюйте елемент і натисніть ⌘V.',
  "App lock isn't available on this device": 'Блокування програми недоступне на цьому пристрої',
  'App lock is not available on this platform': 'Блокування програми недоступне на цій платформі',
  'Authentication cancelled': 'Підтвердження скасовано',
  'Pasting needs accessibility permission': 'Для вставки потрібен дозвіл доступності',
  'Launch at login is unavailable': 'Автозапуск під час входу недоступний',
  'max_items must be between 10 and 100000': 'Значення має бути від 10 до 100 000',
  'auto_cleanup_days must be between 0 and 3650': 'Значення має бути від 0 до 3650',
  'items_per_page must be between 10 and 200': 'Значення має бути від 10 до 200',
  'lock_after_minutes must be between 0 and 1440': 'Значення має бути від 0 до 1440',
  'only update preferences can be changed here': 'Тут можна змінювати лише налаштування оновлень',
  'Clipsa is locked': 'Clipsa заблоковано'
};

const UK_PATTERN_ERRORS: [RegExp, (match: RegExpExecArray) => string][] = [
  [/^Invalid setting: (.+)$/, (m) => `Некоректне налаштування: ${translateErrorMessage(m[1], 'uk')}`],
  [/^invalid hotkey `([^`]+)`: (.+)$/, (m) => `Некоректна гаряча клавіша «${m[1]}»: ${m[2]}`],
  [/^hotkey `([^`]+)` could not be registered: (.+)$/, (m) => `Не вдалося зареєструвати гарячу клавішу «${m[1]}»: ${m[2]}`],
  [/^Windows Hello verification failed \((.+)\)$/, (m) => `Помилка перевірки Windows Hello (${m[1]})`],
  [/^Clipboard error: (.+)$/, (m) => `Помилка буфера обміну: ${m[1]}`],
  [/^Encryption error: (.+)$/, (m) => `Помилка шифрування: ${m[1]}`],
  [/^Decryption error: (.+)$/, (m) => `Помилка розшифрування: ${m[1]}`],
  [/^Key management error: (.+)$/, (m) => `Помилка керування ключами: ${m[1]}`],
  [/^Database error: (.+)$/, (m) => `Помилка бази даних: ${m[1]}`],
  [/^Storage error: (.+)$/, (m) => `Помилка сховища: ${m[1]}`],
  [/^Platform error: (.+)$/, (m) => `Системна помилка: ${m[1]}`]
];

function activeLanguage(): Language {
  if (typeof document !== 'undefined' && document.documentElement.lang === 'uk') return 'uk';
  return 'en';
}

export function translateErrorMessage(message: string, lang: Language): string {
  if (lang !== 'uk') return message;
  const exact = UK_EXACT_ERRORS[message];
  if (exact) return exact;
  for (const [pattern, format] of UK_PATTERN_ERRORS) {
    const match = pattern.exec(message);
    if (match) return format(match);
  }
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
export function errorMessage(err: unknown, lang: Language = activeLanguage()): string {
  return translateErrorMessage(rawErrorMessage(err), lang);
}
