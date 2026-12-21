<script lang="ts">
  import { api } from '../lib/api';
  import { parseMoney } from '../lib/format';
  import { app, act, money, t } from '../lib/store.svelte';
  import Field from '../ui/Field.svelte';
  import Modal from '../ui/Modal.svelte';
  import Segmented from '../ui/Segmented.svelte';

  let { kind, charge, onclose }: { kind: 'pay' | 'refund'; charge: any; onclose: (receiptId?: string) => void } = $props();
  const limit = $derived(kind === 'pay' ? charge.total_cents - charge.paid_cents : charge.refund_due_cents);
  let amount = $state((limit / 100).toFixed(2).replace('.', app.lang === 'en' ? '.' : ','));
  let method = $state('pix'); let note = $state(''); let err = $state('');
  let provider = $state(app.data.providers.mercadoPago || !app.data.providers.stripe ? 'mercadopago' : 'stripe');
  const online = $derived(app.data.providers.mercadoPago || app.data.providers.stripe);

  function cents(): number | null {
    const c = parseMoney(amount);
    if (!(c > 0) || c > limit) { err = c > limit ? t('err_invalid_amount') : t('errMoney'); return null; }
    err = ''; return c;
  }
  async function submit(ev: Event) {
    ev.preventDefault(); const c = cents(); if (c === null) return;
    if (kind === 'pay') {
      const out = await act(() => api(`/api/charges/${charge.id}/payments`, { body: { amount_cents: c, method } }), t('paySaved'));
      if (out) onclose(out.payment_id);
    } else {
      const out = await act(() => api(`/api/charges/${charge.id}/refunds`, { body: { amount_cents: c, method, note } }), t('refundSaved'));
      if (out) onclose();
    }
  }
  async function online_() {
    const c = cents(); if (c === null) return;
    const out = await act(() => api(`/api/charges/${charge.id}/checkout`, { body: { amount_cents: c, provider } }));
    if (out?.url) location.href = out.url;
  }
  const methods = ['pix', 'cartao', 'dinheiro', 'transferencia'].map((m) => ({ value: m, label: t(m as any) }));
</script>

<Modal title="{kind === 'pay' ? t('payTitle') : t('refundTitle')} · {charge.label}" {onclose}>
  <form id="pay-form" onsubmit={submit} style="display:grid;gap:16px" novalidate>
    <dl class="kv panel" style="padding:12px"><dt>{kind === 'pay' ? t('remaining') : t('refundDue')}</dt><dd class="num">{money(limit)}</dd></dl>
    <Field id="pay-amount" label={t('amount')} bind:value={amount} inputmode="decimal" error={err} />
    <Segmented label={t('method')} value={method} onpick={(v) => (method = v)} options={methods} />
    {#if kind === 'refund'}<Field id="pay-note" label={t('refundNote')} bind:value={note} />{/if}
    {#if kind === 'pay'}
      <div class="sect"><p class="muted">{online ? t('onlineHint') : t('providerMissing')}</p>
        {#if app.data.providers.mercadoPago && app.data.providers.stripe}<Segmented label={t('chargeOnline')} value={provider} onpick={(v) => (provider = v)} options={[{ value: 'mercadopago', label: t('providerMP') }, { value: 'stripe', label: t('providerStripe') }]} />{/if}
        <button type="button" class="btn ghost" onclick={online_}>{t('chargeOnline')}</button></div>
    {/if}
  </form>
  {#snippet foot()}<button type="button" class="btn ghost" onclick={() => onclose()}>{t('cancel')}</button>
    <button type="submit" form="pay-form" class="btn primary">{kind === 'pay' ? t('receive') : t('registerRefund')}</button>{/snippet}
</Modal>
