<script lang="ts">
  import { api } from '../lib/api';
  import { atTime, busyRanges } from '../lib/availability';
  import { validatePeriod } from '../lib/domain';
  import { app, act, money, t, toast } from '../lib/store.svelte';
  import Combobox from '../ui/Combobox.svelte';
  import DateRange from '../ui/DateRange.svelte';
  import Modal from '../ui/Modal.svelte';

  let { equipmentId = '', customerId = '', day = '', onclose }: { equipmentId?: string; customerId?: string; day?: string; onclose: (createdId?: string) => void } = $props();
  const start0 = day ? new Date(`${day}T00:00:00`) : null;
  let eqId = $state(equipmentId || app.data.equipment.find((e: any) => e.status !== 'oficina')?.id || '');
  let cuId = $state(customerId || app.customers[0]?.id || '');
  let start = $state<Date | null>(start0); let end = $state<Date | null>(null);
  let pickup = $state('08:00'); let back = $state('18:00'); let inst = $state('1'); let err = $state('');
  const hours = Array.from({ length: 17 }, (_, i) => `${String(6 + i).padStart(2, '0')}:00`).map((h) => ({ value: h, label: h }));
  const eq = $derived(app.data.equipment.find((e: any) => e.id === eqId));
  const busy = $derived(busyRanges(eqId, app.data.reservations));
  const iso = $derived(start && end ? { s: atTime(start, pickup).toISOString(), e: atTime(end, back).toISOString() } : null);
  const days = $derived.by(() => { try { return iso ? validatePeriod(iso.s, iso.e) : 0; } catch { return 0; } });
  const rent = $derived(days * (eq?.daily_cents ?? 0));

  async function submit(ev: Event) {
    ev.preventDefault(); err = '';
    if (!iso) { err = t('errDates'); return; }
    if (!days) { err = t('err_invalid_period'); return; }
    const out = await act(() => api('/api/reservations', { body: { equipment_id: eqId, customer_id: cuId, starts_at: iso.s, ends_at: iso.e, installments: Number(inst) } }));
    if (out) { toast(t('rentalCreated', { n: out.contract_number })); onclose(out.id); }
  }
</script>

<Modal title={t('newRental')} wide onclose={() => onclose()}>
  {#if !app.customers.length}<p>{t('needCustomer')}</p>{:else}
  <form id="rent-form" onsubmit={submit} style="display:grid;gap:16px" novalidate>
    <div class="grid2">
      <Combobox id="nr-eq" label={t('equipmentLbl')} value={eqId} searchable onpick={(v) => { eqId = v; start = null; end = null; }}
        options={app.data.equipment.filter((e: any) => e.status !== 'oficina').map((e: any) => ({ value: e.id, label: `${e.name} · ${money(e.daily_cents)}` }))} />
      <Combobox id="nr-cu" label={t('customerLbl')} value={cuId} searchable onpick={(v) => (cuId = v)} options={app.customers.map((c: any) => ({ value: c.id, label: c.name }))} />
    </div>
    <DateRange {start} {end} {busy} onchange={(s, e) => { start = s; end = e; err = ''; }} />
    <div class="grid2">
      <Combobox id="nr-pick" label={t('pickupTime')} value={pickup} onpick={(v) => (pickup = v)} options={hours} />
      <Combobox id="nr-back" label={t('returnTime')} value={back} onpick={(v) => (back = v)} options={hours} />
      <Combobox id="nr-inst" label={t('installments')} value={inst} onpick={(v) => (inst = v)} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
    </div>
    <dl class="kv panel" style="padding:14px">
      <dt>{t('daysLbl')}</dt><dd class="num">{days || '—'}</dd><dt>{t('rentTotal')}</dt><dd class="num">{days ? money(rent) : '—'}</dd>
      <dt>{t('depositLbl')}</dt><dd class="num">{money(eq?.deposit_cents ?? 0)}</dd><dt>{t('totalLbl')}</dt><dd class="num">{days ? money(rent + (eq?.deposit_cents ?? 0)) : '—'}</dd>
    </dl>
    {#if err}<p class="errmsg" role="alert" style="color:var(--late);font-weight:600">{err}</p>{/if}
  </form>{/if}
  {#snippet foot()}<button type="button" class="btn ghost" onclick={() => onclose()}>{t('cancel')}</button>
    {#if app.customers.length}<button type="submit" form="rent-form" class="btn primary">{t('createRental')}</button>{/if}{/snippet}
</Modal>
