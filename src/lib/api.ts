export class ApiError extends Error {
  constructor(public code: string, public status: number) { super(code); }
}
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const init: RequestInit = { method: opts.method ?? (opts.body || opts.form ? 'POST' : 'GET'), credentials: 'same-origin' };
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) { init.body = JSON.stringify(opts.body); init.headers = { 'Content-Type': 'application/json' }; }
  const r = await fetch(path, init);
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.error || 'error', r.status);
  return data;
}
