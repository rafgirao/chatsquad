import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = join(__dirname, 'locales');

let strings = {};
let fallback = {};

/**
 * Load chat locale strings.
 * @param {string} code - Locale code: 'pt-BR', 'en', 'es'
 */
export async function loadChatLocale(code = 'en') {
  const enPath = join(LOCALES_DIR, 'en.json');
  fallback = JSON.parse(await readFile(enPath, 'utf-8'));

  if (code === 'en') {
    strings = fallback;
    return;
  }

  try {
    const localePath = join(LOCALES_DIR, `${code}.json`);
    strings = JSON.parse(await readFile(localePath, 'utf-8'));
  } catch {
    strings = fallback;
  }
}

/**
 * Translate a key with optional variable interpolation.
 * @param {string} key
 * @param {object} vars - e.g. { name: 'foo', count: 3 }
 * @returns {string}
 */
export function t(key, vars = {}) {
  let str = strings[key] ?? fallback[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, v);
  }
  return str;
}
