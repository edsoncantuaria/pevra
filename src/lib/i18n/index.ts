import { pt, type Key } from './pt';
import { en } from './en';
import { es } from './es';

export type Lang = 'pt' | 'en' | 'es';
export type { Key };
export const dict: Record<Lang, Record<Key, string>> = { pt, en, es };
export const LANGS: { value: Lang; flag: string; code: string; label: string }[] = [
  { value: 'pt', flag: '/flags/br.svg', code: 'PT', label: 'Português (Brasil)' },
  { value: 'en', flag: '/flags/us.svg', code: 'EN', label: 'English' },
  { value: 'es', flag: '/flags/es.svg', code: 'ES', label: 'Español' },
];
export const interpolate = (s: string, vars: Record<string, string | number> = {}) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
