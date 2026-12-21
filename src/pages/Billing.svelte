<script lang="ts">
  import { app, money, t } from '../lib/store.svelte';
  import Combobox from '../ui/Combobox.svelte';
  import Icon from '../ui/Icon.svelte';
  import StateTag from '../ui/StateTag.svelte';
  import Documents from './Documents.svelte';
  import PayModals from './PayModals.svelte';

  let status = $state('open'); let sub = $state<null | { type: 'pay' | 'refund'; charge: any } | { type: 'receipt'; id: string }>(null);
  const rows = $derived(app.data.charges.filter((c: any) => status === 'all' || (status === 'open' ? c.state === 'aberta' || c.state === 'parcial' || c.refund_due_cents > 0 : c.state === status)));
  const openTotal = $derived(app.data.charges.filter((c: any) => c.state !== 'cancelada').reduce((a: number, c: any) => a + Math.max(0, c.total_cents - c.paid_cents), 0));
  const refundTotal = $derived(app.data.charges.reduce((a: number, c: any) => a + c.refund_due_cents, 0));
  const rentalOf = (c: any) => app.data.reservations.find((r: any) => r.id === c.reservation_id);
  const opts = $derived([{ value: 'open', label: t('openTotal') }, { value: 'all', label: t('all') }, ...['paga', 'cancelada'].map((s) => ({ value: s, label: t(s as any) }))]);
  const open = (c: any) => { app.intent = { type: 'rental', id: c.reservation_id }; app.tab = 'rentals'; };
</script>

<div class="page-head"><h1>{t('charges')}</h1></div>
{#if !app.data.providers.mercadoPago && !app.data.providers.stripe}<p class="panel muted" style="padding:12px 14px;margin-bottom:14px"><Icon name="info" size={16} /> {t('providerMissing')}</p>{/if}
{#if app.data.charges.length}
  <div class="exceptions">
    {#if openTotal > 0}<span class="exc">{t('openTotal')} <b>{money(openTotal)}</b></span>{/if}
    {#if refundTotal > 0}<button class="exc late" onclick={() => (status = 'open')}>{t('toRefund')} <b>{money(refundTotal)}</b></button>{/if}
  </div>
  <div class="bar"><div style="min-width:220px"><Combobox id="bl-st" label={t('stateLbl')} value={status} onpick={(v) => (status = v)} options={opts} /></div></div>
  <table class="rows"><thead><tr><th>{t('chargeLbl')}</th><th>{t('customerLbl')}</th><th class="r">{t('total')}</th><th class="r">{t('paid')}</th><th class="r">{t('remaining')}</th><th>{t('stateLbl')}</th><th></th></tr></thead><tbody>
    {#each rows as c (c.id)}
      {@const r = rentalOf(c)}
      <tr class="click" onclick={() => open(c)}>
        <td><strong>{c.label}</strong>{#if c.installments > 1}<small class="num" style="display:block;color:var(--ink2)">{c.installments}x {money(c.parts[0] ?? 0)}</small>{/if}</td>
        <td>{r?.customer_name}</td><td class="r num">{money(c.total_cents)}</td><td class="r num">{money(c.paid_cents)}</td>
        <td class="r num">{money(c.state === 'cancelada' ? 0 : Math.max(0, c.total_cents - c.paid_cents))}</td>
        <td><StateTag state={c.state} />{#if c.refund_due_cents > 0}<small style="display:block;color:var(--late);font-weight:600">{t('refundDue')} {money(c.refund_due_cents)}</small>{/if}</td>
        <td class="acts">
          {#if c.refund_due_cents > 0}<button class="btn small" onclick={(e) => { e.stopPropagation(); sub = { type: 'refund', charge: c }; }}>{t('registerRefund')}</button>
          {:else if c.state === 'aberta' || c.state === 'parcial'}<button class="btn small" onclick={(e) => { e.stopPropagation(); sub = { type: 'pay', charge: c }; }}>{t('receive')}</button>{/if}</td></tr>
    {:else}<tr><td colspan="7" class="empty">{t('noResults')}</td></tr>{/each}
  </tbody></table>
{:else}<div class="panel empty"><p>{t('emptyCharges')}</p></div>{/if}
{#if sub}
  {#if sub.type === 'receipt'}<Documents kind="receipt" id={sub.id} onclose={() => (sub = null)} />
  {:else}<PayModals kind={sub.type} charge={sub.charge} onclose={(rid) => { sub = rid ? { type: 'receipt', id: rid } : null; }} />{/if}
{/if}
