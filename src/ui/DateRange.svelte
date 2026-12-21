<script lang="ts">
  import { addDays, dayKey, sameDay, startOfDay, type Busy } from '../lib/availability';
  import { monthTitle, weekday } from '../lib/format';
  import { app, fmtDay, t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';

  let { start, end, busy, onchange, lockStart = false }: {
    start: Date | null; end: Date | null; busy: Busy[]; onchange: (s: Date | null, e: Date | null) => void; lockStart?: boolean;
  } = $props();
  const today = startOfDay(new Date());
  let view = $state(new Date((start ?? today).getFullYear(), (start ?? today).getMonth(), 1));
  let clash = $state('');
  const blocked = $derived.by(() => {
    const s = new Set<string>();
    for (const b of busy) for (let d = b.from; d <= b.to; d = addDays(d, 1)) s.add(dayKey(d));
    return s;
  });
  const cells = $derived.by(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const lead = first.getDay();
    return Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  });
  const dows = $derived(Array.from({ length: 7 }, (_, i) => weekday(app.lang, new Date(2024, 0, 7 + i))));
  const title = $derived(monthTitle(app.lang, view).replace(/^\p{L}/u, (c) => c.toUpperCase()).replace(/ de /i, ' · '));
  const inRange = (d: Date) => start && end && d > start && d < end;
  const shift = (n: number) => (view = new Date(view.getFullYear(), view.getMonth() + n, 1));

  function pick(d: Date) {
    clash = '';
    if (lockStart && start) { if (d >= start) choose(start, d); return; }
    if (!start || end || d < start) { onchange(d, null); return; }
    choose(start, d);
  }
  function choose(s: Date, e: Date) {
    const hit = busy.find((b) => b.from <= e && b.to >= s);
    if (hit) { clash = t('proofClash', { a: fmtDay(hit.from), b: fmtDay(hit.to) }); onchange(null, null); return; }
    onchange(s, e);
  }
</script>

<div class="cal">
  <div class="cal-head">
    <button type="button" class="btn ghost small icon-only" aria-label={t('monthPrev')} onclick={() => shift(-1)}><Icon name="chevronLeft" /></button>
    <strong class="display" aria-live="polite">{title}</strong>
    <button type="button" class="btn ghost small icon-only" aria-label={t('monthNext')} onclick={() => shift(1)}><Icon name="chevronRight" /></button>
  </div>
  <div class="cal-grid" role="grid" aria-label={t('period')}>
    {#each dows as d}<span class="cal-dow" role="columnheader">{d}</span>{/each}
    {#each cells as d}
      {@const off = d < today || blocked.has(dayKey(d))}
      {@const edge = (start && sameDay(d, start)) || (end && sameDay(d, end))}
      <button type="button" class="cal-day" class:blocked={blocked.has(dayKey(d)) && d >= today} class:in={inRange(d)} class:edge class:today={sameDay(d, today)}
        style:opacity={d.getMonth() === view.getMonth() ? 1 : .45} disabled={off && !edge} aria-pressed={!!edge} aria-label={d.toLocaleDateString(app.lang === 'pt' ? 'pt-BR' : app.lang, { dateStyle: 'full' })}
        onclick={() => pick(d)}>{d.getDate()}</button>
    {/each}
  </div>
  <div class="cal-legend"><span>{t('rangeHint')}</span><span>▨ {t('legendBusy')}</span><span>● {t('legendToday')}</span></div>
  {#if clash}<p class="errmsg" role="alert" style="margin-top:8px;color:var(--late);font-weight:600">{clash}</p>{/if}
</div>
