export const ARCHIVE_FREQUENCIES = ['manual', 'daily', 'weekly', 'monthly'];
export const DEFAULT_ARCHIVE_KEYS = ['归档', 'archived'];

export function defaultArchiveKey(language) {
  return DEFAULT_ARCHIVE_KEYS[language === 'en' ? 1 : 0];
}

// Same calendar boundaries as the native plugin. The wall checks in local time.
export function archivePeriod(frequency, now = new Date()) {
  if (!ARCHIVE_FREQUENCIES.includes(frequency) || frequency === 'manual') return '';
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (frequency === 'weekly') day.setDate(day.getDate() - (day.getDay() + 6) % 7);
  if (frequency === 'monthly') day.setDate(1);
  return `${frequency}:${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
}

export function archiveKeyName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name && name.length <= 100 && !/[\u0000-\u001f\u007f]/u.test(name)
    && !['__proto__', 'constructor', 'prototype'].includes(name.toLowerCase()) ? name : '';
}
