<script lang="ts">
  import { api } from '../lib/api';
  import { atTime, busyRanges, startOfDay } from '../lib/availability';
  import { DAY_MS, rentalDays, settleReturn } from '../lib/domain';
  import { parseMoney } from '../lib/format';
  import { app, act, fmtDate, money, t, toast } from '../lib/store.svelte';
  import Check from '../ui/Check.svelte';
  import Combobox from '../ui/Combobox.svelte';
  import DateRange from '../ui/DateRange.svelte';
  import Field from '../ui/Field.svelte';
  import Modal from '../ui/Modal.svelte';
  import Segmented from '../ui/Segmented.svelte';

  let { kind, rental, onclose }: { kind: 'return' | 'reschedule'; rental: any; onclose: () => void } = $props();

  // Devolução com vistoria: prévia do acerto com a mesma regra do servidor (domain.settleReturn).
  let cond = $state('ok'); let damage = $state(''); let deduct = $state(false); let notes = $state(''); let errD = $state('');
  const dmg = $derived(cond === 'ok' ? 0 : Math.max(0, parseMoney(damage || '0') || 0));
  const daily = $derived(rental.total_cents / rentalDays(rental.starts_at, rental.ends_at));
  const settle = $derived.by(() => settleReturn({ pickedUpAt: rental.picked_up_at || rental.starts_at, returnedAt: new Date().toISOString(), dailyCents: daily, damageCents: dmg, deductDeposit: deduct, depositCents: rental.deposit_cents }));
  const planned = rentalDays(rental.starts_at, rental.ends_at);
  const early = $derived(new Date(rental.ends_at).getTime() - Date.now() > DAY_MS / 2 && settle.days < planned);
  const late = $derived(settle.days > planned);

  async function doReturn(ev: Event) {
    ev.preventDefault();
    if (cond !== 'ok' && damage.trim() && !(parseMoney(damage) >= 0)) { errD = t('errMoney'); return; }
    const out = await act(() => api(`/api/reservations/${rental.id}/return`, { body: { condition: cond, damage_cents: dmg, deduct_deposit: deduct, notes } }));
    if (out) { toast(out.refund_due_cents > 0 ? t('retRefund', { v: money(out.refund_due_cents) }) : t('returnedOk')); onclose(); }
  }

  // Remarcar: reservada troca o período; retirada só a devolução prevista.
  const locked = rental.status === 'retirada';
  let start = $state<Date | null>(startOfDay(new Date(rental.starts_at))); let end = $state<Date | null>(startOfDay(new Date(rental.ends_at)));
  let back = $state(new Date(rental.ends_at).toTimeString().slice(0, 5)); let pick = $state(new Date(rental.starts_at).toTimeString().slice(0, 5));
  const hours = Array.from({ length: 17 }, (_, i) => `${String(6 + i).padStart(2, '0')}:00`);
  const hopts = $derived([...new Set([...hours, back, pick])].sort().map((h) => ({ value: h, label: h })));
  const busy = $derived(busyRanges(rental.equipment_id, app.data.reservations, rental.id));
  async function doReschedule(ev: Event) {
    ev.preventDefault();
    if (!start || !end) { toast(t('errDates'), { kind: 'err' }); return; }
    const out = await act(() => api(`/api/reservations/${rental.id}/reschedule`, { body: { starts_at: atTime(start!, pick).toISOString(), ends_at: atTime(end!, back).toISOString() } }), t('rescheduled'));
    if (out) onclose();
  }
</script>

{#if kind === 'return'}
  <Modal title="{t('returnTitle')} · {rental.equipment_name}" wide {onclose}>
    <form id="ret-form" onsubmit={doReturn} style="display:grid;gap:16px" novalidate>
      <Segmented label={t('condition')} value={cond} onpick={(v) => (cond = v)} options={[{ value: 'ok', label: t('condOk') }, { value: 'avaria', label: t('condDamage') }, { value: 'oficina', label: t('condShop') }]} />
      {#if cond !== 'ok'}
        <Field id="ret-dmg" label={t('damage')} bind:value={damage} inputmode="decimal" error={errD} />
        {#if rental.deposit_cents > 0}<Check label="{t('deductDeposit')} ({money(rental.deposit_cents)})" checked={deduct} onchange={(v) => (deduct = v)} />{/if}
      {/if}
      <Field id="ret-notes" label={t('returnNotes')} bind:value={notes} multiline />
      {#if early}<p class="muted">{t('earlyReturn')}</p>{/if}{#if late}<p class="muted">{t('lateReturn')}</p>{/if}
      <dl class="kv panel" style="padding:14px">
        <dt>{t('settleDays')}</dt><dd class="num">{settle.days}</dd><dt>{t('settleRent')}</dt><dd class="num">{money(settle.rentFinal)}</dd>
        <dt>{t('settleDeposit')}</dt><dd class="num">{money(settle.depositApplied)}</dd><dt>{t('damageCharge')}</dt><dd class="num">{money(settle.extraDamage)}</dd>
      </dl>
    </form>
    {#snippet foot()}<button type="button" class="btn ghost" onclick={onclose}>{t('cancel')}</button><button type="submit" form="ret-form" class="btn primary">{t('confirmReturn')}</button>{/snippet}
  </Modal>
{:else}
  <Modal title="{t('rescheduleTitle')} · {rental.contract_number}" wide {onclose}>
    <form id="res-form" onsubmit={doReschedule} style="display:grid;gap:16px" novalidate>
      <p class="muted">{fmtDate(rental.starts_at)} → {fmtDate(rental.ends_at)}</p>
      <DateRange {start} {end} {busy} lockStart={locked} onchange={(s, e) => { start = s ?? start; end = e; }} />
      <div class="grid2">
        {#if !locked}<Combobox id="rs-pick" label={t('pickupTime')} value={pick} onpick={(v) => (pick = v)} options={hopts} />{/if}
        <Combobox id="rs-back" label={t('returnTime')} value={back} onpick={(v) => (back = v)} options={hopts} />
      </div>
    </form>
    {#snippet foot()}<button type="button" class="btn ghost" onclick={onclose}>{t('cancel')}</button><button type="submit" form="res-form" class="btn primary">{t('reschedule')}</button>{/snippet}
  </Modal>
{/if}
