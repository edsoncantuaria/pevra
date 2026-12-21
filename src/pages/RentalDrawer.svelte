<script lang="ts">
  import { api } from '../lib/api';
  import { app, act, ask, fmtDate, money, t, toast } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  import Menu from '../ui/Menu.svelte';
  import Modal from '../ui/Modal.svelte';
  import StateTag from '../ui/StateTag.svelte';
  import Thumb from '../ui/Thumb.svelte';
  import Documents from './Documents.svelte';
  import PayModals from './PayModals.svelte';
  import RentalModals from './RentalModals.svelte';

  let { id, onclose }: { id: string; onclose: () => void } = $props();
  const r = $derived(app.data.reservations.find((x: any) => x.id === id));
  const charges = $derived(app.data.charges.filter((c: any) => c.reservation_id === id));
  let sub = $state<null | { type: 'return' | 'reschedule' } | { type: 'contract' } | { type: 'receipt'; id: string } | { type: 'pay' | 'refund'; charge: any }>(null);
  const late = $derived(r?.status === 'retirada' && new Date(r.ends_at) < new Date());
  const paymentsOf = (chargeId: string) => app.data.payments.filter((p: any) => p.charge_id === chargeId);

  const pickup = () => act(() => api(`/api/reservations/${id}/checkout`, { method: 'POST' }), t('pickedUp'));
  const cancel = () => ask({ text: t('confirmCancel', { n: r.contract_number }), action: t('yesCancel'), run: async () => {
    const out = await act(() => api(`/api/reservations/${id}/cancel`, { method: 'POST' }));
    if (out) toast(out.refund_due_cents > 0 ? t('cancelledRefund', { v: money(out.refund_due_cents) }) : t('cancelledOk'));
  } });
</script>

{#if r}
<Modal title={r.contract_number} kind="drawer" {onclose}>
  <div class="who"><Thumb url={r.equipment_photo_url} name={r.equipment_name} /><div><strong>{r.equipment_name}</strong><small>{r.customer_name}</small></div>
    <span style="margin-left:auto"><StateTag state={late ? 'atrasado' : r.status === 'retirada' ? 'rua' : r.status} /></span></div>
  <dl class="kv panel" style="padding:14px">
    <dt>{t('period')}</dt><dd>{fmtDate(r.starts_at)} → {fmtDate(r.ends_at)}</dd>
    {#if r.picked_up_at}<dt>{t('pickedAt')}</dt><dd>{fmtDate(r.picked_up_at)}</dd>{/if}
    {#if r.returned_at}<dt>{t('returnedAt')}</dt><dd>{fmtDate(r.returned_at)}</dd>{/if}
    <dt>{t('rentTotal')}</dt><dd class="num">{money(r.rent_final_cents ?? r.total_cents)}</dd><dt>{t('depositLbl')}</dt><dd class="num">{money(r.deposit_cents)}</dd>
    {#if r.deposit_applied_cents}<dt>{t('settleDeposit')}</dt><dd class="num">{money(r.deposit_applied_cents)}</dd>{/if}
  </dl>
  <div class="sect"><h3>{t('charges')}</h3>
    {#each charges as c (c.id)}
      <div class="panel" style="padding:12px;display:grid;gap:8px">
        <div class="row-line" style="border:0;padding:0"><strong>{c.kind === 'avaria' ? t('damageCharge') : t('chargeLbl')}</strong><StateTag state={c.state} /></div>
        <div class="row-line" style="border:0;padding:0"><span class="muted">{t('paid')} / {t('total')}</span><span class="num">{money(c.paid_cents)} / {money(c.total_cents)}</span></div>
        {#each paymentsOf(c.id) as p (p.id)}<div class="row-line"><span class="muted">{fmtDate(p.created_at)} · {t(p.method as any)}</span>
          <button class="btn ghost small" onclick={() => (sub = { type: 'receipt', id: p.id })}><Icon name="receipt" size={16} />{t('receiptLbl')} {money(p.amount_cents)}</button></div>{/each}
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          {#if c.state !== 'paga' && c.state !== 'cancelada'}<button class="btn small" onclick={() => (sub = { type: 'pay', charge: c })}>{t('receive')}</button>{/if}
          {#if c.refund_due_cents > 0}<button class="btn small" onclick={() => (sub = { type: 'refund', charge: c })}>{t('registerRefund')} · {money(c.refund_due_cents)}</button>{/if}
        </div>
      </div>
    {/each}
  </div>
  {#snippet foot()}
    <button class="btn ghost" onclick={() => (sub = { type: 'contract' })}><Icon name="fileDown" size={16} />{t('viewContract')}</button>
    {#if r.status === 'reservada' || r.status === 'retirada'}<Menu items={[{ label: t('reschedule'), run: () => (sub = { type: 'reschedule' }) }, ...(r.status === 'reservada' ? [{ label: t('cancelRental'), run: cancel, danger: true }] : [])]} />{/if}
    {#if r.status === 'reservada'}<button class="btn primary" onclick={pickup}><Icon name="truck" size={16} />{t('pickupBtn')}</button>
    {:else if r.status === 'retirada'}<button class="btn primary" onclick={() => (sub = { type: 'return' })}><Icon name="undo" size={16} />{t('returnBtn')}</button>{/if}
  {/snippet}
</Modal>
{/if}
{#if r && sub}
  {#if sub.type === 'return' || sub.type === 'reschedule'}<RentalModals kind={sub.type} rental={r} onclose={() => (sub = null)} />
  {:else if sub.type === 'contract'}<Documents kind="contract" id={r.id} onclose={() => (sub = null)} />
  {:else if sub.type === 'receipt'}<Documents kind="receipt" id={sub.id} onclose={() => (sub = null)} />
  {:else if sub.type === 'pay' || sub.type === 'refund'}<PayModals kind={sub.type} charge={sub.charge} onclose={(rid) => { sub = rid ? { type: 'receipt', id: rid } : null; }} />{/if}
{/if}
