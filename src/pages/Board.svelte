<script lang="ts">
  import { addDays, dayKey, daysFrom, nextFreeDay, sameDay, segmentsFor, startOfDay } from '../lib/availability';
  import { STATES } from '../lib/domain-ui';
  import { weekday } from '../lib/format';
  import type { Key } from '../lib/i18n';
  import { app, fmtDay, t } from '../lib/store.svelte';
  import Combobox from '../ui/Combobox.svelte';
  import Icon from '../ui/Icon.svelte';
  import StateTag from '../ui/StateTag.svelte';
  import Thumb from '../ui/Thumb.svelte';

  let query = $state(''); let stateF = $state('all'); let category = $state('all');
  let from = $state(startOfDay(new Date()));
  let cols = $state(typeof innerWidth !== 'undefined' && innerWidth > 1500 ? 21 : 14);
  const days = $derived(daysFrom(from, cols));
  const today = startOfDay(new Date());
  const rentals = $derived(app.data.reservations);
  const categories = $derived([...new Set<string>(app.data.equipment.map((e: any) => e.category))].sort());
  const rows = $derived(app.data.equipment.filter((e: any) => {
    const q = query.trim().toLowerCase();
    return (!q || e.name.toLowerCase().includes(q) || String(e.serial).toLowerCase().includes(q))
      && (stateF === 'all' || e.status === stateF) && (category === 'all' || e.category === category);
  }));
  const count = (s: string) => app.data.equipment.filter((e: any) => e.status === s).length;
  const returnsToday = $derived(rentals.filter((r: any) => r.status === 'retirada' && sameDay(new Date(r.ends_at), today)).length);
  const hasCustomers = $derived(app.customers.length > 0);
  const hasRental = $derived(rentals.some((r: any) => r.status !== 'cancelada'));

  const book = (equipmentId: string, day?: Date) => { app.intent = { type: 'newRental', equipmentId, day: day ? dayKey(day) : undefined }; app.tab = 'rentals'; };
  const openRental = (id: string) => { app.intent = { type: 'rental', id }; app.tab = 'rentals'; };
  const freeLabel = (e: any) => {
    if (e.status === 'oficina') return t('oficina');
    if (e.status === 'atrasado') return t('atrasado');
    const d = nextFreeDay(e.id, rentals);
    return !d ? t('noFree') : sameDay(d, today) ? t('freeNow') : t('freeFrom', { d: fmtDay(d) });
  };
  const addEquipment = () => { app.intent = { type: 'newEquipment' }; app.tab = 'equipment'; };
  const addCustomer = () => { app.intent = { type: 'newCustomer' }; app.tab = 'customers'; };
</script>

<div class="page-head">
  <div><h1>{t('boardTitle')}</h1></div>
  {#if app.data.equipment.length}<button class="btn primary" onclick={() => book(rows[0]?.id ?? app.data.equipment[0].id)}><Icon name="plus" />{t('newRental')}</button>{/if}
</div>

{#if !app.data.equipment.length}
  <div class="panel empty">
    <h2>{t('onbTitle')}</h2>
    <p>{t('emptyBoard')}</p>
    <ul class="steps">
      <li class:done={app.data.equipment.length}><span class="dot"><Icon name="check" size={14} /></span>{t('onb1')}</li>
      <li class:done={hasCustomers}><span class="dot"><Icon name="check" size={14} /></span>{t('onb2')}</li>
      <li class:done={hasRental}><span class="dot"><Icon name="check" size={14} /></span>{t('onb3')}</li>
    </ul>
    <button class="btn primary" onclick={addEquipment}><Icon name="plus" />{t('addEquipmentCta')}</button>
  </div>
{:else}
  {#if count('atrasado') || returnsToday || count('oficina')}
    <div class="exceptions">
      {#if count('atrasado')}<button class="exc late" onclick={() => (stateF = 'atrasado')}><Icon name="alert" size={16} />{t('exLate')} <b>{count('atrasado')}</b></button>{/if}
      {#if returnsToday}<button class="exc" onclick={() => { app.tab = 'rentals'; }}><Icon name="calendarClock" size={16} />{t('exToday')} <b>{returnsToday}</b></button>{/if}
      {#if count('oficina')}<button class="exc shop" onclick={() => (stateF = 'oficina')}><Icon name="wrench" size={16} />{t('exShop')} <b>{count('oficina')}</b></button>{/if}
    </div>
  {/if}
  <div class="bar">
    <div class="grow search field"><label class="sr-only" for="b-q">{t('searchEquip')}</label><Icon name="search" size={16} />
      <input id="b-q" class="input" type="search" placeholder={t('searchEquip')} bind:value={query} /></div>
    <div style="min-width:190px"><Combobox id="b-state" label={t('filterState')} value={stateF} onpick={(v) => (stateF = v)}
      options={[{ value: 'all', label: t('allStates') }, ...STATES.map((s) => ({ value: s, label: t(s as Key) }))]} /></div>
    <div style="min-width:190px"><Combobox id="b-cat" label={t('filterCategory')} value={category} onpick={(v) => (category = v)}
      options={[{ value: 'all', label: t('allCategories') }, ...categories.map((c) => ({ value: c, label: c }))]} /></div>
    <div style="display:flex;gap:6px">
      <button class="btn ghost icon-only" aria-label={t('prevRange')} onclick={() => (from = addDays(from, -7))}><Icon name="chevronLeft" /></button>
      <button class="btn ghost" onclick={() => (from = today)}>{t('today')}</button>
      <button class="btn ghost icon-only" aria-label={t('nextRange')} onclick={() => (from = addDays(from, 7))}><Icon name="chevronRight" /></button>
    </div>
  </div>

  <div class="panel board" style="--cols:{cols}" role="region" aria-label={t('boardTitle')}>
    <div class="board-head">
      <span></span>
      {#each days as d}<span class="day" class:today={sameDay(d, today)} class:wknd={d.getDay() === 0 || d.getDay() === 6}>{weekday(app.lang, d)}<b>{d.getDate()}</b></span>{/each}
    </div>
    {#each rows as e (e.id)}
      <div class="board-row">
        <button class="board-who" style="grid-column:1;grid-row:1" onclick={() => { app.intent = { type: 'editEquipment', id: e.id }; app.tab = 'equipment'; }}>
          <Thumb url={e.photo_url} name={e.name} />
          <span class="nm"><strong>{e.name}</strong><small class="num">{freeLabel(e)}</small></span>
        </button>
        {#each days as d, i}
          <button class="cell" class:today={sameDay(d, today)} class:wknd={d.getDay() === 0 || d.getDay() === 6} style="grid-column:{i + 2};grid-row:1" disabled={e.status === 'oficina' || d < today}
            aria-label={t('bookCell', { name: e.name, d: fmtDay(d) })} onclick={() => book(e.id, d)}><span class="plus"><Icon name="plus" size={16} /></span></button>
        {/each}
        {#if e.status === 'oficina'}
          <span class="bar-seg oficina" style="grid-column:2 / span {cols};grid-row:1"><Icon name="wrench" size={14} /><span>{t('oficina')}</span></span>
        {/if}
        {#each segmentsFor(e.id, rentals, days) as s (s.id)}
          <button class="bar-seg {s.status}" style="grid-column:{s.col + 1} / span {s.span};grid-row:1" aria-label="{s.label}: {t('openRental', { name: e.name })}" onclick={() => openRental(s.id)}>
            <span>{s.label}</span></button>
        {/each}
      </div>
    {:else}<p class="empty">{t('emptyFiltered')}</p>{/each}
  </div>

  <div class="board-list">
    {#each rows as e (e.id)}
      <button onclick={() => book(e.id)}>
        <Thumb url={e.photo_url} name={e.name} />
        <span class="info"><strong>{e.name}</strong><small class="num">{freeLabel(e)}</small></span><StateTag state={e.status} />
      </button>
    {:else}<p class="empty">{t('emptyFiltered')}</p>{/each}
  </div>
  {#if !hasCustomers}<p class="muted" style="margin-top:12px">{t('needCustomer')} <button class="btn ghost small" onclick={addCustomer}>{t('addCustomerCta')}</button></p>{/if}
{/if}
