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
  let langOpen = $state(false);
  const LANGS = [
    { value: 'pt', label: 'Português (Brasil)', flag: '/flags/br.svg', code: 'PT' },
    { value: 'en', label: 'English', flag: '/flags/us.svg', code: 'EN' },
    { value: 'es', label: 'Español', flag: '/flags/es.svg', code: 'ES' },
  ] as const;
  let infoOpen = $state<string | null>(null);
  let boardQuery = $state('');
  let boardFilter = $state<'all' | 'galpao' | 'reservado' | 'rua' | 'atrasado' | 'oficina'>('all');
  let eqOpen = $state(false);
  let cuOpen = $state(false);
  let resOpen = $state(false);
  let payCharge = $state<any>(null);
  let payMenu = $state<string | null>(null);
  const lateCount = $derived(data.equipment.filter((e: any) => e.status === 'atrasado').length);
  const boardCounts = $derived(Object.fromEntries(['galpao', 'reservado', 'rua', 'atrasado', 'oficina'].map((s) => [s, data.equipment.filter((e: any) => e.status === s).length])));
  const openChargesTotal = $derived(data.charges.reduce((a: number, c: any) => a + Math.max(0, c.total_cents - c.paid_cents), 0));
  const filteredBoard = $derived(data.equipment.filter((e: any) => {
    const q = boardQuery.trim().toLowerCase();
    const hit = !q || e.name.toLowerCase().includes(q) || String(e.serial || '').toLowerCase().includes(q);
    return hit && (boardFilter === 'all' || e.status === boardFilter);
  }));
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
    editingId = null; photoFile = null; currentPhoto = ''; eqOpen = false;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    photoPreview = '';
  }
  function startEdit(item: any) {
    editingId = item.id;
    eq = { name: item.name, category: item.category, serial: item.serial, daily: String(item.daily_cents / 100),
      deposit: String(item.deposit_cents / 100), status: item.status === 'oficina' ? 'oficina' : 'galpao', notes: item.notes || '' };
    currentPhoto = item.photo_url || ''; photoFile = null; photoPreview = '';
    eqOpen = true;
  }
  const demoBoard = [
    { id: 'gerador', name: 'Gerador 15 kVA', category: 'gerador', status: 'galpao', daily: 45000, deposit: 100000, lift: 0, slot: 152 },
    { id: 'andaime', name: 'Andaime tubular 2x2', category: 'andaime', status: 'rua', daily: 9000, deposit: 30000, lift: 16, slot: 196 },
    { id: 'betoneira', name: 'Betoneira 400 L', category: 'betoneira', status: 'atrasado', daily: 18000, deposit: 50000, lift: 4, slot: 164 },
    { id: 'compressor', name: 'Compressor 10 pcm', category: 'compressor', status: 'reservado', daily: 22000, deposit: 60000, lift: 10, slot: 152 },
  ];
  // Silhuetas próprias do galpão (viewBox 120x120) — cheias em casa, contorno vazado na rua.
  const SIL: Record<string, string> = {
    gerador: '<rect x="24" y="20" width="20" height="10" rx="2"/><rect x="26" y="30" width="16" height="24"/><path d="M16 54h88v36a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4z"/><rect x="66" y="40" width="26" height="14" rx="2"/><rect x="12" y="88" width="96" height="6" rx="2"/><circle cx="34" cy="98" r="9"/><circle cx="86" cy="98" r="9"/>',
    andaime: '<rect x="26" y="12" width="10" height="96"/><rect x="84" y="12" width="10" height="96"/><rect x="26" y="12" width="68" height="10"/><rect x="26" y="48" width="68" height="10"/><rect x="26" y="86" width="68" height="10"/><path d="M31 82 89 44v12L31 94z"/>',
    betoneira: '<rect x="30" y="22" width="66" height="36" rx="18" transform="rotate(-16 63 40)"/><path d="M44 56h11l-7 36H38z"/><path d="M77 56h11l7 36H85z"/><rect x="40" y="90" width="44" height="7" rx="2"/><circle cx="90" cy="97" r="9"/>',
    compressor: '<rect x="14" y="60" width="92" height="32" rx="16"/><rect x="28" y="90" width="8" height="16"/><rect x="86" y="90" width="8" height="16"/><rect x="30" y="36" width="32" height="26" rx="3"/><rect x="64" y="44" width="14" height="18" rx="2"/><rect x="80" y="28" width="8" height="24"/><rect x="80" y="26" width="22" height="8" rx="4"/>',
  };
  // Vinhetas a giz das etapas (cadastrar → reservar → cobrar/devolver).
  const VIG: Record<string, string> = {
    s1: '<path d="M30 4v14a9 9 0 0 0 18 0"/><rect x="16" y="36" width="48" height="34" rx="4"/><circle cx="24" cy="44" r="3"/><path d="M28 56h24M28 63h14"/><path d="M80 54h40"/><path d="M110 46l10 8-10 8"/>',
    s2: '<rect x="18" y="30" width="104" height="46" rx="4"/><path d="M18 44h104"/><path d="M34 20v12M106 20v12"/><rect x="58" y="52" width="24" height="15" rx="2"/><path d="M62 52v-5a8 8 0 0 1 16 0v5"/>',
    s3: '<rect x="20" y="16" width="44" height="66" rx="3"/><path d="M28 32h28M28 42h28M28 52h16"/><path d="M74 80c38 6 52-28 32-52"/><path d="M112 36l-6-10-10 5"/><path d="M112 12v10a9 9 0 0 1-18 0"/>',
  };
  let fichaId = $state<string | null>(null);
  let demoAway = $state<Record<string, boolean>>({});
  const planoRooms = [
    { id: 'galpao', icon: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 10h18M8 10v8M13 10v8M18 10v8"/>' },
    { id: 'cadastrar', icon: '<rect x="4" y="9" width="16" height="11" rx="2"/><circle cx="8" cy="13" r="1.6"/><path d="M12 16h5"/>' },
    { id: 'reservar', icon: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><rect x="9" y="13" width="6" height="4" rx="1"/>' },
    { id: 'cobrar', icon: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>' },
  ] as const;
  let planoAtivo = $state('galpao');
  const isAway = (item: (typeof demoBoard)[number]) =>
    (item.status === 'rua' || item.status === 'atrasado') ? !demoAway[item.id] : !!demoAway[item.id];
  const wallWord = (item: (typeof demoBoard)[number]) =>
    isAway(item) ? (item.status === 'atrasado' ? 'atrasado' : 'rua') : (item.status === 'reservado' ? 'reservado' : 'galpao');
  const fichaItem = $derived(demoBoard.find((b) => b.id === fichaId) ?? null);
  function toggleFicha(id: string) { fichaId = fichaId === id ? null : id; }
  function toggleDemo() {
    if (!fichaId) return;
    demoAway = { ...demoAway, [fichaId]: !demoAway[fichaId] };
  }
  function goTo(id: string) {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  }
  $effect(() => {
    if (view !== 'landing') return;
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) planoAtivo = e.target.id;
    }, { rootMargin: '-35% 0px -55% 0px' });
    for (const id of ['galpao', 'cadastrar', 'reservar', 'cobrar']) {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  });
  const tabs = ['board', 'equipment', 'customers', 'reservations', 'charges'] as const;
  const tabIcon: Record<string, string> = {
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    equipment: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    customers: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.6M17.5 15.3c2.1.6 3.5 2.2 3.5 4.7"/>',
    reservations: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    charges: '<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z"/><path d="M9 8h6M9 12h6"/>',
  };
</script>

{#snippet picker(id: string, label: string, value: string, options: { value: string; label: string }[], onpick: (v: string) => void)}
  <div><span class="fld-label" id="{id}-label">{label}</span>
  <div class="picker">
    <button type="button" class="picker-btn" id={id} aria-haspopup="listbox" aria-expanded={openPicker === id}
      aria-labelledby="{id}-label {id}" onclick={() => (openPicker = openPicker === id ? null : id)}>
      <span>{options.find((o) => o.value === value)?.label ?? t('selectHint')}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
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
{#snippet icon(name: string)}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html tabIcon[name]}</svg>{/snippet}
{#snippet toast()}
  {#if error}<div class="toast toast-err" role="alert"><span>! {error}</span><button aria-label={t('close')} onclick={() => (error = '')}>×</button></div>{/if}
  {#if notice}<div class="toast toast-ok" role="status"><span>{notice}</span><button aria-label={t('close')} onclick={() => (notice = '')}>×</button></div>{/if}
{/snippet}
{#snippet info(id: string, text: string)}
  <span class="info-wrap"><button type="button" class="info" aria-label={text} aria-expanded={infoOpen === id}
    onclick={() => (infoOpen = infoOpen === id ? null : id)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></button>
  {#if infoOpen === id}<span class="info-pop" role="note">{text}<button aria-label={t('close')} onclick={() => (infoOpen = null)}>×</button></span>{/if}</span>
{/snippet}

<header class="topbar" class:topbar-wall={view !== 'app'}>
  <div class="logo"><span class="logo-mark">P</span> Pevra</div>
  <div class="spacer"></div>
  <div class="lang">
    <button type="button" class="lang-btn" aria-haspopup="menu" aria-expanded={langOpen}
      aria-label="{LANGS.find((l) => l.value === lang)?.code}, {LANGS.find((l) => l.value === lang)?.label}"
      onclick={() => (langOpen = !langOpen)}>
      <img class="flag" src={LANGS.find((l) => l.value === lang)?.flag} alt="" width="20" height="15" />
      {LANGS.find((l) => l.value === lang)?.code}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    {#if langOpen}
      <div class="lang-menu" role="menu" aria-label="Idioma / Language / Idioma">
        {#each LANGS as l}
          <button type="button" role="menuitemradio" aria-checked={lang === l.value} class:ativo={lang === l.value}
            onclick={() => { lang = l.value; langOpen = false; }}>
            <img class="flag" src={l.flag} alt="" width="20" height="15" />{l.label}
            {#if lang === l.value}<svg class="lang-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
  {#if user}<span class="company">{user.company}</span><button class="btn ghost small" onclick={() => act(async () => { await api('/api/auth/logout', { method: 'POST' }); user = null; view = 'landing'; })}>{t('logout')}</button>
  {:else if view !== 'auth'}<button class="btn ghost" onclick={() => { authMode = 'login'; view = 'auth'; }}>{t('login')}</button>{/if}
</header>
{@render toast()}
{#if payMenu}<button type="button" class="menu-back" aria-hidden="true" tabindex="-1" onclick={() => (payMenu = null)}></button>{/if}
{#if confirmBox}
  <div class="modal-back modal-back-top" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) confirmBox = null; }}>
    <div class="modal" role="alertdialog" aria-modal="true" aria-label={confirmBox.body}>
      <p>{confirmBox.body}</p>
      <div class="modal-actions">
        <button class="btn ghost" onclick={() => (confirmBox = null)}>{t('keep')}</button>
        <button class="btn danger" onclick={() => { const run = confirmBox!.run; confirmBox = null; run(); }}>{confirmBox.action}</button>
      </div>
    </div>
  </div>
{/if}

{#if eqOpen}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) resetEqForm(); }}>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-label={editingId ? t('edit') : t('newEquipment')}>
      <button type="button" class="modal-x" aria-label={t('close')} onclick={resetEqForm}>×</button>
        <form class="modal-form" onsubmit={(e) => { e.preventDefault(); act(async () => {
            const payload = { ...eq, daily_cents: Math.round(moneyIn(eq.daily) * 100), deposit_cents: Math.round(moneyIn(eq.deposit || '0') * 100) };
            if (editingId) { await api(`/api/equipment/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) }); await uploadPhoto(editingId); }
            else { const created = await api('/api/equipment', { method: 'POST', body: JSON.stringify(payload) }); await uploadPhoto(created.id); }
            resetEqForm();
          }); }}>
          <h2>{editingId ? t('edit') : t('newEquipment')}</h2><div class="grid2">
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
            <button type="button" class="btn ghost" onclick={() => document.getElementById('eq-photo')?.click()}>{t('choosePhoto')}</button>
            <span>{photoFile ? photoFile.name : t('noPhoto')}</span>
          </div>
          <input class="sr-only" id="eq-photo" type="file" tabindex="-1" aria-label={t('photo')} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onchange={pickPhoto} />
          <p class="hint">{t('photoHint')}</p>
          {#if editingId && currentPhoto && !photoFile}<p><button type="button" class="btn ghost small" onclick={() => askConfirm(t('confirmRemovePhoto'), t('yesRemove'), () => act(async () => { await api(`/api/equipment/${editingId}/photo`, { method: 'DELETE' }); currentPhoto = ''; }))}>{t('removePhoto')}</button></p>{/if}
          <p><button class="btn">{t('save')}</button> <button type="button" class="btn ghost" onclick={resetEqForm}>{t('cancel')}</button>
          {#if editingId}<button type="button" class="btn ghost" onclick={resetEqForm}>{t('cancelEdit')}</button>{/if}</p>
        </form>
    </div>
  </div>
{/if}
{#if cuOpen}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) cuOpen = false; }}>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-label={t('newCustomer')}>
      <button type="button" class="modal-x" aria-label={t('close')} onclick={() => (cuOpen = false)}>×</button>
        <form class="modal-form" onsubmit={(e) => { e.preventDefault(); act(async () => { await api('/api/customers', { method: 'POST', body: JSON.stringify(cu) }); cu = { name: '', document: '', email: '', phone: '', address: '' }; cuOpen = false; }); }}>
          <h2>{t('newCustomer')}</h2><div class="grid2">
            <div><label for="cu-name">{t('name')}</label><input id="cu-name" bind:value={cu.name} required /></div>
            <div><label for="cu-doc">{t('document')}</label><input id="cu-doc" bind:value={cu.document} /></div>
            <div><label for="cu-email">{t('email')}</label><input id="cu-email" type="email" bind:value={cu.email} /></div>
            <div><label for="cu-phone">{t('phone')}</label><input id="cu-phone" bind:value={cu.phone} /></div>
            <div><label for="cu-addr">{t('address')}</label><input id="cu-addr" bind:value={cu.address} /></div>
          </div><p><button class="btn">{t('save')}</button> <button type="button" class="btn ghost" onclick={() => { cu = { name: '', document: '', email: '', phone: '', address: '' }; cuOpen = false; }}>{t('cancel')}</button></p>
        </form>
    </div>
  </div>
{/if}
{#if resOpen}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) resOpen = false; }}>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-label={t('newReservation')}>
      <button type="button" class="modal-x" aria-label={t('close')} onclick={() => (resOpen = false)}>×</button>
        <form class="modal-form" onsubmit={(e) => { e.preventDefault(); act(async () => { const st = parseMasked(res.starts_at), en = parseMasked(res.ends_at); if (!st || !en || en <= st) throw new Error(t('errDate')); await api('/api/reservations', { method: 'POST', body: JSON.stringify({ ...res, starts_at: st.toISOString(), ends_at: en.toISOString(), installments: Number(res.installments) }) }); resOpen = false; }); }}>
          <h2>{t('newReservation')}</h2><div class="grid2">
            {@render picker('res-eq', t('equipment'), res.equipment_id, data.equipment.map((item: any) => ({ value: item.id, label: `${item.name} · ${money(item.daily_cents)}` })), (v) => (res.equipment_id = v))}
            {@render picker('res-cu', t('customer'), res.customer_id, customers.map((c: any) => ({ value: c.id, label: c.name })), (v) => (res.customer_id = v))}
            <div><label for="res-start">{t('starts')}</label><input id="res-start" inputmode="numeric" placeholder={t('dateHint')} value={res.starts_at} oninput={(e) => (res.starts_at = maskDate((e.target as HTMLInputElement).value))} required /></div>
            <div><label for="res-end">{t('ends')}</label><input id="res-end" inputmode="numeric" placeholder={t('dateHint')} value={res.ends_at} oninput={(e) => (res.ends_at = maskDate((e.target as HTMLInputElement).value))} required /></div>
            {@render picker('res-inst', t('installments'), String(res.installments), Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` })), (v) => (res.installments = Number(v)))}
          </div><p><button class="btn">{t('reserve')}</button> <button type="button" class="btn ghost" onclick={() => (resOpen = false)}>{t('cancel')}</button></p>
        </form>
    </div>
  </div>
{/if}
{#if returning}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) returning = null; }}>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-label={t('returnIt')}>
      <button type="button" class="modal-x" aria-label={t('close')} onclick={() => (returning = null)}>×</button>
          <form class="modal-form" onsubmit={(e) => { e.preventDefault(); act(async () => { await api(`/api/reservations/${returning.id}/return`, { method: 'POST', body: JSON.stringify({ condition: ret.condition, damage_cents: Math.round(moneyIn(ret.damage || '0') * 100), notes: ret.notes }) }); returning = null; }); }}>
            <h2>{t('returnIt')} · {returning.equipment_name}</h2>
            {@render picker('ret-cond', t('condition'), ret.condition, [{ value: 'ok', label: t('ok') }, { value: 'avaria', label: t('avaria') }, { value: 'oficina', label: t('toWorkshop') }], (v) => (ret.condition = v))}
            <label for="ret-damage">{t('damage')}</label><input id="ret-damage" inputmode="decimal" bind:value={ret.damage} />
            <label for="ret-notes">{t('notes')}</label><textarea id="ret-notes" bind:value={ret.notes}></textarea>
            <p><button class="btn">{t('confirmReturn')}</button> <button type="button" class="btn ghost" onclick={() => (returning = null)}>{t('cancel')}</button></p>
          </form>
    </div>
  </div>
{/if}
{#if payCharge}
  <div class="modal-back" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) payCharge = null; }}>
    <div class="modal" role="dialog" aria-modal="true" aria-label={t('payPartial')}>
      <button type="button" class="modal-x" aria-label={t('close')} onclick={() => (payCharge = null)}>×</button>
      <form class="modal-form" onsubmit={(e) => { e.preventDefault(); act(async () => { await api(`/api/charges/${payCharge.id}/payments`, { method: 'POST', body: JSON.stringify({ amount_cents: Math.round(moneyIn(payAmounts[payCharge.id] || '0') * 100), method: 'pix' }) }); payCharge = null; }); }}>
        <h2>{t('payPartial')} · {payCharge.label}</h2>
        <label for="pay-modal">{t('amount')}</label><input id="pay-modal" inputmode="decimal" bind:value={payAmounts[payCharge.id]} />
        <p><button class="btn">{t('receive')}</button> <button type="button" class="btn ghost" onclick={() => (payCharge = null)}>{t('cancel')}</button></p>
      </form>
    </div>
  </div>
{/if}

{#if view === 'landing'}
  <main class="wall" id="galpao">
    <section class="wall-hero">
      <div class="wall-copy">
        <h1>{t('tagline')}</h1>
        <p>{t('sub')}</p>
        <button class="btn brand" onclick={() => { authMode = 'register'; view = 'auth'; }}>{t('start')}</button>
      </div>
      <section class="wall-board" aria-label="{t('baySign')} — {t('demoData')}">
        <div class="wall-sign">
          <span class="stencil">{t('baySign')}</span>
          <span class="sep" aria-hidden="true"></span>
          <span class="chip-demo">{t('demoData')}</span>
          {@render info('wall', t('infoBoard'))}
        </div>
        <div class="vaos">
          {#each demoBoard as item, i}
            <button type="button" class="vao" class:away={isAway(item)} style="--lift:{item.lift}px; --slot-h:{item.slot}px"
              aria-expanded={fichaId === item.id} aria-controls="ficha" onclick={() => toggleFicha(item.id)}>
              <span class="vao-num" aria-hidden="true">0{i + 1}</span>
              <svg class="vao-hook" width="32" height="26" viewBox="0 0 32 26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M13 2v12a8 8 0 0 0 16 0V8"/></svg>
              <span class="vao-slot" aria-hidden="true">
                <svg class="sil sil-outline stc-{wallWord(item)}" viewBox="0 0 120 120">{@html SIL[item.category]}</svg>
                <svg class="sil sil-full" viewBox="0 0 120 120">{@html SIL[item.category]}</svg>
              </span>
              <span class="vao-name">{item.name}</span>
              <span class="vao-state stc-{wallWord(item)}">{t(wallWord(item) as Key)}</span>
            </button>
          {/each}
        </div>
        {#if fichaItem}
          {@const away = isAway(fichaItem)}{@const word = wallWord(fichaItem)}
          <aside class="ficha" id="ficha" role="region" aria-labelledby="ficha-title">
            <button type="button" class="ficha-x" aria-label={t('close')} onclick={() => (fichaId = null)}>×</button>
            <h2 id="ficha-title">{fichaItem.name}</h2>
            <p class="ficha-state st-{word}"><span class="tag st-{word}">{t(word as Key)}</span></p>
            <dl class="ficha-grid">
              <div><dt>{t('dailyShort')}</dt><dd>{money(fichaItem.daily)}</dd></div>
              <div><dt>{t('depositShort')}</dt><dd>{money(fichaItem.deposit)}</dd></div>
            </dl>
            <p class="ficha-note">
              {#if word === 'atrasado'}{t('lateHint')} {t('lockedPeriod')}{:else if away || word === 'reservado'}{t('lockedPeriod')}{:else}{t('freeYard')}{/if}
            </p>
            <button type="button" class="btn brand" onclick={toggleDemo}>{t(away ? 'demoIn' : 'demoOut')}</button>
          </aside>
        {/if}
      </section>
    </section>
    <section class="flow">
      <div class="flow-inner">
        <section class="step" id="cadastrar">
          <div class="step-num" aria-hidden="true">01</div>
          <div class="step-txt"><h3>{t('flow1')}</h3><p>{t('flow1d')}</p></div>
          <svg class="step-vig" viewBox="0 0 140 100" aria-hidden="true">{@html VIG.s1}</svg>
        </section>
        <section class="step alt" id="reservar">
          <div class="step-num" aria-hidden="true">02</div>
          <div class="step-txt"><h3>{t('flow2')}</h3><p>{t('flow2d')}</p></div>
          <svg class="step-vig" viewBox="0 0 140 100" aria-hidden="true">{@html VIG.s2}</svg>
        </section>
        <section class="step" id="cobrar">
          <div class="step-num" aria-hidden="true">03</div>
          <div class="step-txt"><h3>{t('flow3')}</h3><p>{t('flow3d')}</p></div>
          <svg class="step-vig" viewBox="0 0 140 100" aria-hidden="true">{@html VIG.s3}</svg>
        </section>
      </div>
    </section>
  </main>
  <footer class="floor">
    <span class="floor-mark" aria-hidden="true">PEVRA</span>
    <p>{t('footerNote')}</p>
  </footer>
  <nav class="plano" aria-label={t('board')}>
    {#each planoRooms as room}
      <button type="button" class:ativo={planoAtivo === room.id} aria-current={planoAtivo === room.id ? 'true' : undefined}
        aria-label="{t(room.id === 'galpao' ? 'navYard' : room.id === 'cadastrar' ? 'navRegister' : room.id === 'reservar' ? 'navBook' : 'navCharge')}"
        onclick={() => goTo(room.id)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html room.icon}</svg>
        <span aria-hidden="true">{t(room.id === 'galpao' ? 'navYard' : room.id === 'cadastrar' ? 'navRegister' : room.id === 'reservar' ? 'navBook' : 'navCharge')}</span>
      </button>
    {/each}
  </nav>
{:else if view === 'auth'}
  <main class="wall-auth"><form class="auth" onsubmit={submitAuth}>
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
      {#each tabs as tb}<button aria-current={tab === tb ? 'page' : undefined} onclick={() => (tab = tb)}>{@render icon(tb)}{t(tb)}{#if tb === 'board' && lateCount}<span class="nav-badge" title={t('atrasado')}>{lateCount}</span>{/if}</button>{/each}
    </nav>
    <main class="main">
      {#if tab === 'board'}
        <h1>{t('today')} {@render info('board', t('infoBoard'))}</h1>
        <input class="search" type="search" placeholder={t('searchBoard')} aria-label={t('searchBoard')} bind:value={boardQuery} />
        <div class="chips" role="group" aria-label={t('board')}>
          <button type="button" class="chip" aria-pressed={boardFilter === 'all'} onclick={() => (boardFilter = 'all')}>{t('all')} <b>{data.equipment.length}</b></button>
          {#each ['galpao', 'reservado', 'rua', 'atrasado', 'oficina'] as s}
            <button type="button" class="chip st-{s}" aria-pressed={boardFilter === s} onclick={() => (boardFilter = boardFilter === s ? 'all' : (s as typeof boardFilter))}>{t(s as Key)} <b>{boardCounts[s]}</b></button>
          {/each}
          {#if openChargesTotal > 0}<button type="button" class="chip chip-charges" onclick={() => (tab = 'charges')}>{t('openCharges')} <b>{money(openChargesTotal)}</b></button>{/if}
        </div>
        <table class="rows"><thead><tr><th>{t('name')}</th><th>{t('serial')}</th><th>{t('daily')}</th><th>{t('board')}</th></tr></thead><tbody>
          {#each filteredBoard as item}
            <tr>
              <td><strong>{item.name}</strong></td><td class="meta">{item.serial}</td><td>{money(item.daily_cents)}</td>
              <td><span class="tag st-{item.status}">{t(item.status as Key)}</span></td></tr>
          {:else}<tr><td class="empty-cell" colspan="4"><svg class="empty-sil" viewBox="0 0 120 120" aria-hidden="true">{@html SIL.gerador}</svg><span class="empty">{t('emptyBoard')}</span><button class="btn" onclick={() => { resetEqForm(); eqOpen = true; }}>{t('newEquipment')}</button></td></tr>{/each}
        </tbody></table>
      {:else if tab === 'equipment'}
        <div class="page-head"><h1>{t('equipment')}</h1><button class="btn" onclick={() => { resetEqForm(); eqOpen = true; }}>{t('newEquipment')}</button></div>
        <table class="rows"><thead><tr><th>{t('photo')}</th><th>{t('name')}</th><th>{t('category')}</th><th>{t('daily')}</th><th>{t('board')}</th><th></th></tr></thead><tbody>
          {#each data.equipment as item}<tr><td>{#if item.photo_url}<img class="thumb" src={item.photo_url} alt="{t('photoAlt')} {item.name}" />{/if}</td><td><strong>{item.name}</strong><br />{item.serial}</td><td>{item.category}</td><td>{money(item.daily_cents)}</td>
            <td><span class="tag st-{item.status}">{t(item.status as Key)}</span></td>
            <td><button class="btn ghost small" onclick={() => startEdit(item)}>{t('edit')}</button>
            <button class="btn ghost small" onclick={() => act(() => api(`/api/equipment/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: item.status === 'oficina' ? 'galpao' : 'oficina' }) }))}>{item.status === 'oficina' ? t('galpao') : t('oficina')}</button></td></tr>{/each}
        </tbody></table>
      {:else if tab === 'customers'}
        <div class="page-head"><h1>{t('customers')}</h1><button class="btn" onclick={() => (cuOpen = true)}>{t('newCustomer')}</button></div>
        <table class="rows"><thead><tr><th>{t('name')}</th><th>{t('document')}</th><th>{t('phone')}</th><th>{t('email')}</th></tr></thead><tbody>
          {#each customers as c}<tr><td><strong>{c.name}</strong></td><td>{c.document}</td><td>{c.phone}</td><td>{c.email}</td></tr>{/each}
        </tbody></table>
      {:else if tab === 'reservations'}
        <div class="page-head"><h1>{t('reservations')}</h1><button class="btn" onclick={() => (resOpen = true)}>{t('newReservation')}</button></div>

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
          {#each data.charges as ch}<tr><td><strong>{ch.label}</strong><br /><span class="tag st-{ch.state}">{t(ch.state as Key)}</span></td>
            <td>{money(ch.total_cents)}</td><td>{money(ch.paid_cents)}</td><td>{money(ch.total_cents - ch.paid_cents)}</td>
            <td>{ch.installments}x {money(ch.parts[0])}</td>
            <td>{#if ch.state !== 'paga'}
              <span class="row-actions">
                <button class="btn small" onclick={() => (payCharge = ch)}>{t('receive')}</button>
                <button type="button" class="btn ghost small row-menu-btn" aria-label={t('moreActions')} aria-haspopup="menu" aria-expanded={payMenu === ch.id} onclick={() => (payMenu = payMenu === ch.id ? null : ch.id)}>…</button>
                {#if payMenu === ch.id}
                  <span class="row-menu" role="menu">
                    <button type="button" role="menuitem" onclick={() => { payMenu = null; act(async () => { const r = await api(`/api/charges/${ch.id}/checkout`, { method: 'POST', body: JSON.stringify({ provider: data.providers.mercadoPago ? 'mercadopago' : 'stripe' }) }); location.href = r.url; }); }}>{t('chargeOnline')}</button>
                  </span>
                {/if}
              </span>
            {/if}</td></tr>{/each}
        </tbody></table>
      {/if}
    </main>
    <nav class="bottombar" aria-label="Pevra">
      {#each tabs as tb}<button aria-current={tab === tb ? 'page' : undefined} onclick={() => (tab = tb)}>{@render icon(tb)}{t(tb)}{#if tb === 'board' && lateCount}<span class="nav-badge" title={t('atrasado')}>{lateCount}</span>{/if}</button>{/each}
    </nav>
  </div>
{/if}
