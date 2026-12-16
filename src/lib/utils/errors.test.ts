import { describe, expect, it } from 'vitest';
import { errorMessage, rawErrorMessage, translateErrorMessage } from './errors.ts';

describe('translateErrorMessage', () => {
  it('translates exact messages into Ukrainian and leaves English intact', () => {
    expect(translateErrorMessage('Clipsa is locked', 'uk')).toBe('Clipsa заблоковано');
    expect(translateErrorMessage('Clipsa is locked', 'en')).toBe('Clipsa is locked');
    expect(translateErrorMessage('Unknown error', 'uk')).toBe('Невідома помилка');
  });

  it('translates nested messages after error prefixes', () => {
    expect(translateErrorMessage('Platform error: Launch at login is unavailable', 'uk')).toBe(
      'Системна помилка: Автозапуск під час входу недоступний'
    );
    expect(translateErrorMessage('Platform error: Pasting needs accessibility permission', 'uk')).toBe(
      'Системна помилка: Для вставки потрібен дозвіл доступності'
    );
    expect(translateErrorMessage('Invalid setting: max_items must be between 10 and 100000', 'uk')).toBe(
      'Некоректне налаштування: Значення має бути від 10 до 100 000'
    );
    expect(translateErrorMessage('Database error: disk I/O error', 'uk')).toBe(
      'Помилка бази даних: disk I/O error'
    );
  });

  it('translates dynamic hotkey and Windows Hello errors', () => {
    expect(translateErrorMessage('invalid hotkey `Ctrl+Bad`: unknown key', 'uk')).toBe(
      'Некоректна гаряча клавіша «Ctrl+Bad»: unknown key'
    );
    expect(
      translateErrorMessage('hotkey `Ctrl+Shift+V` could not be registered: already in use', 'uk')
    ).toBe('Не вдалося зареєструвати гарячу клавішу «Ctrl+Shift+V»: already in use');
    expect(translateErrorMessage('Windows Hello verification failed (DeviceNotPresent)', 'uk')).toBe(
      'Помилка перевірки Windows Hello (DeviceNotPresent)'
    );
  });

  it('handles unknown error inputs safely', () => {
    expect(rawErrorMessage('')).toBe('Unknown error');
    expect(rawErrorMessage(new Error('Clipsa is locked'))).toBe('Clipsa is locked');
    expect(errorMessage('', 'uk')).toBe('Невідома помилка');
    expect(errorMessage({ message: 'Authentication cancelled' }, 'uk')).toBe(
      'Підтвердження скасовано'
    );
  });
});
