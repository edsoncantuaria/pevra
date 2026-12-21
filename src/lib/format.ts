import type { Lang } from './i18n';

const LOCALE: Record<Lang, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
export const money = (lang: Lang, cents: number) =>
  (cents / 100).toLocaleString(LOCALE[lang], { style: 'currency', currency: 'BRL' });
export const dateTime = (lang: Lang, iso: string) =>
  new Date(iso).toLocaleString(LOCALE[lang], { dateStyle: 'short', timeStyle: 'short' });
export const dateOnly = (lang: Lang, iso: string | Date) =>
  new Date(iso).toLocaleDateString(LOCALE[lang], { day: '2-digit', month: 'short' });
export const weekday = (lang: Lang, d: Date) => d.toLocaleDateString(LOCALE[lang], { weekday: 'short' }).replace('.', '');
export const monthTitle = (lang: Lang, d: Date) => d.toLocaleDateString(LOCALE[lang], { month: 'long', year: 'numeric' });
export const parseMoney = (v: string): number => {
  const s = String(v).trim().replace(/\s/g, '');
  const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  const n = Number(norm);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};
