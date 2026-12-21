import { api, ApiError } from './api';
import { dict, interpolate, type Key, type Lang } from './i18n';
import { money as fmtMoney, dateTime, dateOnly } from './format';

type Toast = { id: number; text: string; kind: 'ok' | 'err'; action?: { label: string; run: () => void } };
type Confirm = { text: string; action: string; danger?: boolean; run: () => void };

const savedLang = (typeof localStorage !== 'undefined' && localStorage.getItem('pevra_lang')) as Lang | null;
const guessLang = (): Lang => {
  if (savedLang && savedLang in dict) return savedLang;
  const n = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'pt';
  return n === 'en' ? 'en' : n === 'es' ? 'es' : 'pt';
};

export const app = $state({
  lang: guessLang() as Lang,
  user: null as null | { id: string; company: string; email: string },
  booted: false,
  data: { equipment: [], reservations: [], charges: [], payments: [], refunds: [], providers: {} } as any,
  customers: [] as any[],
  toasts: [] as Toast[],
  confirm: null as Confirm | null,
  tab: 'board' as 'board' | 'equipment' | 'customers' | 'rentals' | 'charges' | 'reports' | 'account',
  /** Pedidos entre telas: abrir drawer de locação, nova locação com equipamento/dia, cobrança. */
  intent: null as null | { type: 'rental'; id: string } | { type: 'newRental'; equipmentId?: string; day?: string; customerId?: string } | { type: 'charge'; id: string } | { type: 'newEquipment' } | { type: 'editEquipment'; id: string } | { type: 'newCustomer' },
});

export const t = (key: Key, vars?: Record<string, string | number>) => interpolate(dict[app.lang][key] ?? key, vars);
export const setLang = (l: Lang) => { app.lang = l; localStorage.setItem('pevra_lang', l); document.documentElement.lang = l === 'pt' ? 'pt-BR' : l; };
export const money = (c: number) => fmtMoney(app.lang, c);
export const fmtDate = (iso: string) => dateTime(app.lang, iso);
export const fmtDay = (iso: string | Date) => dateOnly(app.lang, iso);

export function errText(e: unknown): string {
  const code = e instanceof ApiError ? e.code : e instanceof Error ? e.message : 'error';
  const key = `err_${code}` as Key;
  return key in dict.pt ? t(key) : (dict.pt[code as Key] ? t(code as Key) : t('errGeneric'));
}

let seq = 0;
export function toast(text: string, opts: { kind?: 'ok' | 'err'; action?: Toast['action'] } = {}) {
  const item: Toast = { id: ++seq, text, kind: opts.kind ?? 'ok', action: opts.action };
  app.toasts = [...app.toasts, item];
  setTimeout(() => dismiss(item.id), opts.action ? 9000 : 6000);
}
export const dismiss = (id: number) => { app.toasts = app.toasts.filter((x) => x.id !== id); };
export const ask = (c: Confirm) => { app.confirm = c; };

export async function refresh() {
  [app.data, app.customers] = await Promise.all([api('/api/dashboard'), api('/api/customers')]);
}
/** Executa uma ação da API, recarrega os dados e mostra o erro traduzido sem perder o que foi digitado. */
export async function act<T>(fn: () => Promise<T>, okText?: string): Promise<T | undefined> {
  try {
    const out = await fn();
    await refresh();
    if (okText) toast(okText);
    return out;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { app.user = null; return undefined; }
    toast(errText(e), { kind: 'err' });
    return undefined;
  }
}
export async function boot() {
  try { app.user = await api('/api/me'); await refresh(); } catch { app.user = null; }
  app.booted = true;
}
export async function signOut() {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  app.user = null; app.tab = 'board';
}
