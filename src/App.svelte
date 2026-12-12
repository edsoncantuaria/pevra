<script lang="ts">
  import { onMount } from 'svelte';
  import { dict, type Lang, type Key } from './lib/i18n';

  let lang = $state<Lang>('pt');
  const t = (k: Key) => dict[lang][k];
  let user = $state<any>(null);
  let view = $state<'landing' | 'auth' | 'app'>('landing');
  let authMode = $state<'login' | 'register' | 'forgot' | 'reset'>('register');
  let tab = $state<'board' | 'equipment' | 'customers' | 'reservations' | 'charges'>('board');
  let data = $state<any>({ equipment: [], reservations: [], charges: [], providers: {} });
  let customers = $state<any[]>([]);
  let error = $state(''); let notice = $state('');
  let auth = $state({ company: '', email: '', password: '' });
  let resetToken = $state('');
  let eq = $state({ name: '', category: '', serial: '', daily: '', deposit: '', status: 'galpao', notes: '' });
  let cu = $state({ name: '', document: '', email: '', phone: '', address: '' });
  let res = $state({ equipment_id: '', customer_id: '', starts_at: '', ends_at: '', installments: 1 });
  let returning = $state<any>(null);
  let ret = $state({ condition: 'ok', damage: '', notes: '' });
  let payAmounts = $state<Record<string, string>>({});
  let editingId = $state<string | null>(null);
  let photoFile = $state<File | null>(null);
  let photoPreview = $state('');
  let currentPhoto = $state('');
  let openPicker = $state<string | null>(null);
  let infoOpen = $state<string | null>(null);
  let confirmBox = $state<{ body: string; action: string; run: () => void } | null>(null);
  const askConfirm = (body: string, action: string, run: () => void) => { confirmBox = { body, action, run }; };
  function pickerKey(e: KeyboardEvent) {
    const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=option]'));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { openPicker = null; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)]?.focus(); }
  }
  function maskDate(v: string): string {
    const d = v.replace(/\D/g, '').slice(0, 12);
    let out = d.slice(0, 2); if (d.length > 2) out += '/' + d.slice(2, 4);
    if (d.length > 4) out += '/' + d.slice(4, 8);
    if (d.length > 8) out += ' ' + d.slice(8, 10);
    if (d.length > 10) out += ':' + d.slice(10, 12);
    return out;
  }
  function parseMasked(v: string): Date | null {
    const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/); if (!m) return null;
    const [, a, b, y, hh, mm] = m.map(Number) as unknown as number[];
    const day = lang === 'en' ? b : a, mon = lang === 'en' ? a : b;
    const dt = new Date(y, mon - 1, day, hh, mm);
    return dt.getFullYear() === y && dt.getMonth() === mon - 1 && dt.getDate() === day && hh < 24 && mm < 60 ? dt : null;
  }
  const moneyIn = (v: string) => Number(String(v).replace(',', '.'));

  const money = (cents: number) => (cents / 100).toLocaleString(lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR', { style: 'currency', currency: 'BRL' });
  const dateFmt = (s: string) => new Date(s).toLocaleString(lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const statusIcon: Record<string, string> = { galpao: '▣', reservado: '◷', rua: '➜', atrasado: '!', oficina: '⚒', aberta: '○', parcial: '◐', paga: '✓' };
  const statusColor: Record<string, string> = { galpao: '#27451F', reservado: '#5B3FA8', rua: '#2B5CE6', atrasado: '#B3122E', oficina: '#8A5200' };

  function silhouette(category: string, status: string): string {
    const c = statusColor[status] || '#27451F';
    const k = category.toLowerCase();
    let shape: string;
    if (k.includes('gerador') || k.includes('generator')) shape = `<rect x='14' y='22' width='72' height='34' rx='4'/><circle cx='32' cy='39' r='9' fill='#F4F1E3'/><rect x='52' y='30' width='24' height='6' fill='#F4F1E3'/>`;
    else if (k.includes('andaime') || k.includes('scaffold')) shape = `<path d='M22 58V12h8v46M70 58V12h8v46M22 24h56M22 42h56M30 12l40 46M70 12L30 58' stroke='${c}' stroke-width='6' fill='none'/>`;
    else if (k.includes('betoneira') || k.includes('mixer')) shape = `<ellipse cx='46' cy='32' rx='26' ry='20'/><path d='M30 48l-8 12M62 48l8 12M18 60h56' stroke='${c}' stroke-width='6' fill='none'/>`;
    else if (k.includes('compressor')) shape = `<rect x='16' y='34' width='58' height='20' rx='10'/><rect x='30' y='18' width='28' height='16' rx='3'/><circle cx='30' cy='58' r='6'/><circle cx='62' cy='58' r='6'/>`;
    else if (k.includes('escada') || k.includes('ladder')) shape = `<path d='M34 60L46 10M66 60L54 10M40 42h20M44 28h12' stroke='${c}' stroke-width='6' fill='none'/>`;
    else shape = `<rect x='16' y='26' width='52' height='26' rx='4'/><rect x='62' y='16' width='8' height='36'/><circle cx='30' cy='56' r='7'/><circle cx='58' cy='56' r='7'/>`;
    const empty = status !== 'galpao' && status !== 'oficina';
    return `<svg viewBox='0 0 100 68' role='img' aria-hidden='true'><g fill='${c}' opacity='${empty ? 0.48 : 1}'>${shape}</g>${empty ? `<ellipse cx='50' cy='62' rx='34' ry='4' fill='${c}' opacity='.75'/>` : ''}</svg>`;
  }

  async function api(path: string, opts: RequestInit = {}): Promise<any> {
    const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
    const data: any = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'error');
    return data;
  }
  async function refresh() {
    data = await api('/api/dashboard');
    customers = await api('/api/customers');
    if (!data.equipment.some((e: any) => e.id === res.equipment_id) && data.equipment[0]) res.equipment_id = data.equipment[0].id;
    if (!customers.some((c: any) => c.id === res.customer_id) && customers[0]) res.customer_id = customers[0].id;
  }
  onMount(async () => {
    const q = new URLSearchParams(location.search);
    if (q.get('reset')) { resetToken = q.get('reset') || ''; authMode = 'reset'; view = 'auth'; return; }
    try { user = await api('/api/me'); view = 'app'; await refresh(); } catch { /* landing */ }
  });
  async function submitAuth(e: Event) {
    e.preventDefault(); error = ''; notice = '';
    try {
      if (authMode === 'register') user = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(auth) });
      else if (authMode === 'login') user = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(auth) });
      else if (authMode === 'forgot') { await api('/api/auth/forgot', { method: 'POST', body: JSON.stringify({ email: auth.email }) }); notice = '✓'; return; }
      else { await api('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token: resetToken, password: auth.password }) }); authMode = 'login'; notice = '✓'; return; }
      view = 'app'; await refresh();
    } catch (err: any) { error = err.message; }
  }
  const errText = (code: string) => code === 'photo_type_invalid' ? t('errPhotoType')
    : code === 'photo_too_large' ? t('errPhotoLarge')
    : code === 'photo_empty' ? t('errPhotoEmpty')
    : code === 'photo_storage_not_configured' ? t('errPhotoStorage') : code;
  async function act(fn: () => Promise<any>) {
    error = ''; notice = '';
    try { await fn(); await refresh(); } catch (err: any) { error = errText(err.message); }
  }
  function pickPhoto(e: Event) {
    const input = e.target as HTMLInputElement;
    photoFile = input.files?.[0] ?? null;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    photoPreview = photoFile ? URL.createObjectURL(photoFile) : '';
  }
  async function uploadPhoto(equipmentId: string) {
    if (!photoFile) return;
    const form = new FormData(); form.append('photo', photoFile);
    const r = await fetch(`/api/equipment/${equipmentId}/photo`, { method: 'POST', body: form });
    const data: any = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'error');
  }
  function resetEqForm() {
    eq = { name: '', category: '', serial: '', daily: '', deposit: '', status: 'galpao', notes: '' };
    editingId = null; photoFile = null; currentPhoto = '';
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    photoPreview = '';
  }
  function startEdit(item: any) {
    editingId = item.id;
    eq = { name: item.name, category: item.category, serial: item.serial, daily: String(item.daily_cents / 100),
      deposit: String(item.deposit_cents / 100), status: item.status === 'oficina' ? 'oficina' : 'galpao', notes: item.notes || '' };
    currentPhoto = item.photo_url || ''; photoFile = null; photoPreview = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const demoBoard = [
    { name: 'Gerador 15 kVA', category: 'gerador', status: 'galpao' },
    { name: 'Andaime tubular', category: 'andaime', status: 'rua' },
    { name: 'Betoneira 400 L', category: 'betoneira', status: 'atrasado' },
    { name: 'Compressor 10 pcm', category: 'compressor', status: 'reservado' },
  ];
  const tabs = ['board', 'equipment', 'customers', 'reservations', 'charges'] as const;
  const tabIcon: Record<string, string> = { board: '▦', equipment: '⚙', customers: '☺', reservations: '◷', charges: 'R$' };
</script>

{#snippet picker(id: string, label: string, value: string, options: { value: string; label: string }[], onpick: (v: string) => void)}
  <div><span class="fld-label" id="{id}-label">{label}</span>
  <div class="picker">
    <button type="button" class="picker-btn" id={id} aria-haspopup="listbox" aria-expanded={openPicker === id}
      aria-labelledby="{id}-label {id}" onclick={() => (openPicker = openPicker === id ? null : id)}>
      <span>{options.find((o) => o.value === value)?.label ?? t('selectHint')}</span><span aria-hidden="true">▾</span>
    </button>
    {#if openPicker === id}
      <div class="picker-list" role="listbox" aria-labelledby="{id}-label" tabindex="-1" onkeydown={pickerKey}>
        {#each options as o}
          <button type="button" role="option" aria-selected={o.value === value} class="picker-opt" class:sel={o.value === value}
            onclick={() => { onpick(o.value); openPicker = null; document.getElementById(id)?.focus(); }}>
            <span aria-hidden="true">{o.value === value ? '✓' : ''}</span>{o.label}
          </button>
        {/each}
      </div>
    {/if}
  </div></div>
{/snippet}
{#snippet toast()}
  {#if error}<div class="toast toast-err" role="alert"><span>! {error}</span><button aria-label={t('close')} onclick={() => (error = '')}>×</button></div>{/if}
  {#if notice}<div class="toast toast-ok" role="status"><span>{notice}</span><button aria-label={t('close')} onclick={() => (notice = '')}>×</button></div>{/if}
{/snippet}
{#snippet info(id: string, text: string)}
  <span class="info-wrap"><button type="button" class="info" aria-label={text} aria-expanded={infoOpen === id}
    onclick={() => (infoOpen = infoOpen === id ? null : id)}>ⓘ</button>
  {#if infoOpen === id}<span class="info-pop" role="note">{text}<button aria-label={t('close')} onclick={() => (infoOpen = null)}>×</button></span>{/if}</span>
{/snippet}

<header class="topbar">
  <div class="logo"><span class="logo-mark">P</span> Pevra</div>
  <div class="spacer"></div>
  <div class="lang" role="group" aria-label="Idioma / Language / Idioma">
    {#each ['pt', 'en', 'es'] as l}<button aria-pressed={lang === l} onclick={() => (lang = l as Lang)}>{l.toUpperCase()}</button>{/each}
  </div>
  {#if user}<span>{user.company}</span><button class="btn ghost small" onclick={() => act(async () => { await api('/api/auth/logout', { method: 'POST' }); user = null; view = 'landing'; })}>{t('logout')}</button>
  {:else if view !== 'auth'}<button class="btn ghost" onclick={() => { authMode = 'login'; view = 'auth'; }}>{t('login')}</button>{/if}
</header>
{@render toast()}
{#if confirmBox}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) confirmBox = null; }}>
    <div class="modal" role="alertdialog" aria-modal="true" aria-label={confirmBox.body}>
      <p>{confirmBox.body}</p>
      <div class="modal-actions">
        <button class="btn ghost" onclick={() => (confirmBox = null)}>{t('keep')}</button>
        <button class="btn danger" onclick={() => { const run = confirmBox!.run; confirmBox = null; run(); }}>{confirmBox.action}</button>
      </div>
    </div>
  </div>
{/if}

{#if view === 'landing'}
  <main>
    <section class="hero perforated">
      <div>
        <h1>{t('tagline')}</h1>
        <p>{t('sub')}</p>
        <button class="btn" onclick={() => { authMode = 'register'; view = 'auth'; }}>{t('start')}</button>
      </div>
      <div class="board" aria-label={t('board')}>
        <h2>{t('today')} {@render info('board', t('infoBoard'))}</h2>
        <div class="bays">
          {#each demoBoard as item}
            <div class="bay">{@html silhouette(item.category, item.status)}<div class="nm">{item.name}</div>
              <span class="tag st-{item.status}">{statusIcon[item.status]} {t(item.status as Key)}</span></div>
          {/each}
        </div>
      </div>
    </section>
    <section class="flow">
      <section><div class="num">1</div><h3>{t('flow1')}</h3><p>{t('flow1d')}</p></section>
      <section><div class="num">2</div><h3>{t('flow2')}</h3><p>{t('flow2d')}</p></section>
      <section><div class="num">3</div><h3>{t('flow3')}</h3><p>{t('flow3d')}</p></section>
    </section>
  </main>
{:else if view === 'auth'}
  <main><form class="auth" onsubmit={submitAuth}>
    <h1>{authMode === 'register' ? t('register') : authMode === 'login' ? t('login') : t('resetTitle')}</h1>
    {#if authMode === 'register'}<label for="company">{t('company')}</label><input id="company" bind:value={auth.company} required />{/if}
    {#if authMode !== 'reset'}<label for="email">{t('email')}</label><input id="email" type="email" bind:value={auth.email} required autocomplete="email" />{/if}
    {#if authMode !== 'forgot'}<label for="password">{authMode === 'reset' ? t('newPassword') : t('password')}</label>
      <input id="password" type="password" bind:value={auth.password} required minlength="8" autocomplete={authMode === 'login' ? 'current-password' : 'new-password'} />{/if}
    <p><button class="btn" type="submit">{authMode === 'register' ? t('register') : authMode === 'login' ? t('login') : authMode === 'forgot' ? t('resetSend') : t('resetDo')}</button></p>
    {#if authMode === 'login'}<button type="button" class="btn ghost small" onclick={() => (authMode = 'forgot')}>{t('forgot')}</button>{/if}
    {#if authMode !== 'register'}<button type="button" class="btn ghost small" onclick={() => (authMode = 'register')}>{t('register')}</button>{/if}
  </form></main>
{:else}
  <div class="shell">
    <nav class="bays-nav" aria-label="Pevra">
      {#each tabs as tb}<button aria-current={tab === tb ? 'page' : undefined} onclick={() => (tab = tb)}><span>{tabIcon[tb]}</span>{t(tb)}</button>{/each}
    </nav>
    <main class="main">
      {#if tab === 'board'}
        <h1>{t('today')} {@render info('board', t('infoBoard'))}</h1>
        <div class="counts">
          {#each ['galpao', 'reservado', 'rua', 'atrasado', 'oficina'] as s}
            <span class="st-{s}">{statusIcon[s]} {t(s as Key)}: {data.equipment.filter((e: any) => e.status === s).length}</span>
          {/each}
          <span>{t('charges')}: {money(data.charges.reduce((a: number, c: any) => a + Math.max(0, c.total_cents - c.paid_cents), 0))}</span>
        </div>
        <div class="board perforated"><div class="bays">
          {#each data.equipment as item}
            <div class="bay">{#if item.photo_url}<img class="bay-photo st-img-{item.status}" src={item.photo_url} alt="{t('photoAlt')} {item.name}" />{:else}{@html silhouette(item.category, item.status)}{/if}<div class="nm">{item.name}</div>
              <div class="meta">{item.serial} · {money(item.daily_cents)}</div>
              <span class="tag st-{item.status}">{statusIcon[item.status]} {t(item.status as Key)}</span></div>
          {:else}<p>{t('empty')}</p>{/each}
        </div></div>
      {:else if tab === 'equipment'}
        <h1>{t('equipment')}</h1>
        <form class="panel" onsubmit={(e) => { e.preventDefault(); act(async () => {
            const payload = { ...eq, daily_cents: Math.round(moneyIn(eq.daily) * 100), deposit_cents: Math.round(moneyIn(eq.deposit || '0') * 100) };
            if (editingId) { await api(`/api/equipment/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) }); await uploadPhoto(editingId); }
            else { const created = await api('/api/equipment', { method: 'POST', body: JSON.stringify(payload) }); await uploadPhoto(created.id); }
            resetEqForm();
          }); }}>
          <h2>{editingId ? t('edit') : t('addEquipment')}</h2><div class="grid2">
            <div><label for="eq-name">{t('name')}</label><input id="eq-name" bind:value={eq.name} required /></div>
            <div><label for="eq-cat">{t('category')}</label><input id="eq-cat" bind:value={eq.category} /></div>
            <div><label for="eq-serial">{t('serial')}</label><input id="eq-serial" bind:value={eq.serial} /></div>
            <div><label for="eq-daily">{t('daily')}</label><input id="eq-daily" inputmode="decimal" bind:value={eq.daily} required /></div>
            <div><label for="eq-dep">{t('deposit')}</label><input id="eq-dep" inputmode="decimal" bind:value={eq.deposit} /></div>
            {@render picker('eq-status', t('board'), eq.status, [{ value: 'galpao', label: t('galpao') }, { value: 'oficina', label: t('oficina') }], (v) => (eq.status = v))}
          </div>
          <span class="fld-label">{editingId && currentPhoto ? t('changePhoto') : t('photo')}</span>
          {#if photoPreview || currentPhoto}<img class="form-photo" src={photoPreview || currentPhoto} alt="{t('photoAlt')} {eq.name}" />{/if}
          <div class="filepick">
            <button type="button" class="btn ghost" onclick={() => document.getElementById('eq-photo')?.click()}>▣ {t('choosePhoto')}</button>
            <span>{photoFile ? photoFile.name : t('noPhoto')}</span>
          </div>
          <input class="sr-only" id="eq-photo" type="file" tabindex="-1" aria-label={t('photo')} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onchange={pickPhoto} />
          <p class="hint">{t('photoHint')}</p>
          {#if editingId && currentPhoto && !photoFile}<p><button type="button" class="btn ghost small" onclick={() => askConfirm(t('confirmRemovePhoto'), t('yesRemove'), () => act(async () => { await api(`/api/equipment/${editingId}/photo`, { method: 'DELETE' }); currentPhoto = ''; }))}>{t('removePhoto')}</button></p>{/if}
          <p><button class="btn">{t('save')}</button>
          {#if editingId}<button type="button" class="btn ghost" onclick={resetEqForm}>{t('cancelEdit')}</button>{/if}</p>
        </form>
        <table class="rows"><thead><tr><th>{t('photo')}</th><th>{t('name')}</th><th>{t('category')}</th><th>{t('daily')}</th><th>{t('board')}</th><th></th></tr></thead><tbody>
          {#each data.equipment as item}<tr><td>{#if item.photo_url}<img class="thumb" src={item.photo_url} alt="{t('photoAlt')} {item.name}" />{:else}<span class="thumb thumb-empty" aria-hidden="true">{@html silhouette(item.category, item.status)}</span>{/if}</td><td><strong>{item.name}</strong><br />{item.serial}</td><td>{item.category}</td><td>{money(item.daily_cents)}</td>
            <td><span class="tag st-{item.status}">{statusIcon[item.status]} {t(item.status as Key)}</span></td>
            <td><button class="btn ghost small" onclick={() => startEdit(item)}>{t('edit')}</button>
            <button class="btn ghost small" onclick={() => act(() => api(`/api/equipment/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: item.status === 'oficina' ? 'galpao' : 'oficina' }) }))}>{item.status === 'oficina' ? t('galpao') : t('oficina')}</button></td></tr>{/each}
        </tbody></table>
      {:else if tab === 'customers'}
        <h1>{t('customers')}</h1>
        <form class="panel" onsubmit={(e) => { e.preventDefault(); act(async () => { await api('/api/customers', { method: 'POST', body: JSON.stringify(cu) }); cu = { name: '', document: '', email: '', phone: '', address: '' }; }); }}>
          <h2>{t('addCustomer')}</h2><div class="grid2">
            <div><label for="cu-name">{t('name')}</label><input id="cu-name" bind:value={cu.name} required /></div>
            <div><label for="cu-doc">{t('document')}</label><input id="cu-doc" bind:value={cu.document} /></div>
            <div><label for="cu-email">{t('email')}</label><input id="cu-email" type="email" bind:value={cu.email} /></div>
            <div><label for="cu-phone">{t('phone')}</label><input id="cu-phone" bind:value={cu.phone} /></div>
            <div><label for="cu-addr">{t('address')}</label><input id="cu-addr" bind:value={cu.address} /></div>
          </div><p><button class="btn">{t('save')}</button></p>
        </form>
        <table class="rows"><thead><tr><th>{t('name')}</th><th>{t('document')}</th><th>{t('phone')}</th><th>{t('email')}</th></tr></thead><tbody>
          {#each customers as c}<tr><td><strong>{c.name}</strong></td><td>{c.document}</td><td>{c.phone}</td><td>{c.email}</td></tr>{/each}
        </tbody></table>
      {:else if tab === 'reservations'}
        <h1>{t('reservations')}</h1>
        <form class="panel" onsubmit={(e) => { e.preventDefault(); act(async () => { const st = parseMasked(res.starts_at), en = parseMasked(res.ends_at); if (!st || !en || en <= st) throw new Error(t('errDate')); await api('/api/reservations', { method: 'POST', body: JSON.stringify({ ...res, starts_at: st.toISOString(), ends_at: en.toISOString(), installments: Number(res.installments) }) }); }); }}>
          <h2>{t('newReservation')}</h2><div class="grid2">
            {@render picker('res-eq', t('equipment'), res.equipment_id, data.equipment.map((item: any) => ({ value: item.id, label: `${item.name} · ${money(item.daily_cents)}` })), (v) => (res.equipment_id = v))}
            {@render picker('res-cu', t('customer'), res.customer_id, customers.map((c: any) => ({ value: c.id, label: c.name })), (v) => (res.customer_id = v))}
            <div><label for="res-start">{t('starts')}</label><input id="res-start" inputmode="numeric" placeholder={t('dateHint')} value={res.starts_at} oninput={(e) => (res.starts_at = maskDate((e.target as HTMLInputElement).value))} required /></div>
            <div><label for="res-end">{t('ends')}</label><input id="res-end" inputmode="numeric" placeholder={t('dateHint')} value={res.ends_at} oninput={(e) => (res.ends_at = maskDate((e.target as HTMLInputElement).value))} required /></div>
            {@render picker('res-inst', t('installments'), String(res.installments), Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` })), (v) => (res.installments = Number(v)))}
          </div><p><button class="btn">{t('reserve')}</button></p>
        </form>
        {#if returning}
          <form class="panel" onsubmit={(e) => { e.preventDefault(); act(async () => { await api(`/api/reservations/${returning.id}/return`, { method: 'POST', body: JSON.stringify({ condition: ret.condition, damage_cents: Math.round(moneyIn(ret.damage || '0') * 100), notes: ret.notes }) }); returning = null; }); }}>
            <h2>{t('returnIt')} · {returning.equipment_name}</h2>
            {@render picker('ret-cond', t('condition'), ret.condition, [{ value: 'ok', label: t('ok') }, { value: 'avaria', label: t('avaria') }, { value: 'oficina', label: t('toWorkshop') }], (v) => (ret.condition = v))}
            <label for="ret-damage">{t('damage')}</label><input id="ret-damage" inputmode="decimal" bind:value={ret.damage} />
            <label for="ret-notes">{t('notes')}</label><textarea id="ret-notes" bind:value={ret.notes}></textarea>
            <p><button class="btn">{t('confirmReturn')}</button></p>
          </form>
        {/if}
        <table class="rows"><thead><tr><th>{t('contract')}</th><th>{t('equipment')}</th><th>{t('customer')}</th><th>{t('starts')}</th><th>{t('total')}</th><th></th></tr></thead><tbody>
          {#each data.reservations as r}<tr><td><strong>{r.contract_number}</strong><br />{r.status}</td><td>{#if r.equipment_photo_url}<img class="thumb" src={r.equipment_photo_url} alt="{t('photoAlt')} {r.equipment_name}" />{/if} {r.equipment_name}</td><td>{r.customer_name}</td>
            <td>{dateFmt(r.starts_at)} → {dateFmt(r.ends_at)}</td><td>{money(r.total_cents + r.deposit_cents)}</td>
            <td>{#if r.status === 'reservada'}<button class="btn small" onclick={() => act(() => api(`/api/reservations/${r.id}/checkout`, { method: 'POST' }))}>{t('checkout')}</button>
              <button class="btn ghost small" onclick={() => askConfirm(t('confirmCancelRes'), t('yesCancel'), () => act(() => api(`/api/reservations/${r.id}/cancel`, { method: 'POST' })))}>{t('cancel')}</button>
              {:else if r.status === 'retirada'}<button class="btn small" onclick={() => (returning = r)}>{t('returnIt')}</button>{/if}</td></tr>{/each}
        </tbody></table>
      {:else}
        <h1>{t('charges')} {@render info('charge', t('infoCharge'))}</h1>
        <table class="rows"><thead><tr><th>{t('contract')}</th><th>{t('total')}</th><th>{t('paid')}</th><th>{t('remaining')}</th><th>{t('installments')}</th><th></th></tr></thead><tbody>
          {#each data.charges as ch}<tr><td><strong>{ch.label}</strong><br /><span class="tag st-{ch.state}">{statusIcon[ch.state]} {t(ch.state as Key)}</span></td>
            <td>{money(ch.total_cents)}</td><td>{money(ch.paid_cents)}</td><td>{money(ch.total_cents - ch.paid_cents)}</td>
            <td>{ch.installments}x {money(ch.parts[0])}</td>
            <td>{#if ch.state !== 'paga'}
              <label for="pay-{ch.id}">{t('amount')}</label><input id="pay-{ch.id}" inputmode="decimal" bind:value={payAmounts[ch.id]} />
              <button class="btn small" onclick={() => act(() => api(`/api/charges/${ch.id}/payments`, { method: 'POST', body: JSON.stringify({ amount_cents: Math.round(moneyIn(payAmounts[ch.id] || '0') * 100), method: 'pix' }) }))}>{t('payPartial')}</button>
              <button class="btn ghost small" onclick={() => act(async () => { const r = await api(`/api/charges/${ch.id}/checkout`, { method: 'POST', body: JSON.stringify({ provider: data.providers.mercadoPago ? 'mercadopago' : 'stripe' }) }); location.href = r.url; })}>{t('chargeOnline')}</button>
            {/if}</td></tr>{/each}
        </tbody></table>
      {/if}
    </main>
    <nav class="bottombar" aria-label="Pevra">
      {#each tabs as tb}<button aria-current={tab === tb ? 'page' : undefined} onclick={() => (tab = tb)}><span>{tabIcon[tb]}</span>{t(tb)}</button>{/each}
    </nav>
  </div>
{/if}
