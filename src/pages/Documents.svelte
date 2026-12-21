<script lang="ts">
  import { api } from '../lib/api';
  import { app, fmtDate, money, t } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  import Modal from '../ui/Modal.svelte';

  let { kind, id, onclose }: { kind: 'contract' | 'receipt'; id: string; onclose: () => void } = $props();
  let doc = $state<any>(null); let failed = $state(false);
  $effect(() => { api(kind === 'contract' ? `/api/reservations/${id}/contract` : `/api/payments/${id}/receipt`).then((d) => (doc = d)).catch(() => (failed = true)); });
  const issued = $derived(new Date().toLocaleDateString(app.lang === 'pt' ? 'pt-BR' : app.lang));
  const methodKey = (m: string) => (['pix', 'cartao', 'dinheiro', 'transferencia'].includes(m) ? m : 'pix');
</script>

<Modal title={kind === 'contract' ? t('contractTitle') : t('receiptTitle')} wide {onclose}>
  {#if failed}<p role="alert">{t('err_not_found')}</p>
  {:else if !doc}<p class="muted">{t('loading')}</p>
  {:else if kind === 'contract'}
    {@const r = doc.reservation}
    <article class="doc" style="display:grid;gap:14px">
      <header class="row-line"><strong class="display" style="font-size:20px">{r.contract_number}</strong><span class="muted">{t('issued')} {fmtDate(r.created_at)}</span></header>
      <dl class="kv"><dt>{t('lessor')}</dt><dd>{doc.company.company}</dd><dt>{t('lessee')}</dt><dd>{doc.customer.name} {doc.customer.document}</dd></dl>
      <div class="sect"><h3>{t('object')}</h3>
        <div class="who">{#if doc.equipment.photo_url}<img class="thumb" src={doc.equipment.photo_url} alt="{t('photoAlt')} {doc.equipment.name}" />{/if}
          <div><strong>{doc.equipment.name}</strong><small>{doc.equipment.serial} · {doc.equipment.category}</small></div></div></div>
      <dl class="kv"><dt>{t('period')}</dt><dd>{fmtDate(r.starts_at)} → {fmtDate(r.ends_at)}</dd><dt>{t('rentTotal')}</dt><dd class="num">{money(r.total_cents)}</dd>
        <dt>{t('depositLbl')}</dt><dd class="num">{money(r.deposit_cents)}</dd><dt>{t('installments')}</dt><dd class="num">{doc.installments}x</dd>
        {#if r.picked_up_at}<dt>{t('pickedAt')}</dt><dd>{fmtDate(r.picked_up_at)}</dd>{/if}{#if r.returned_at}<dt>{t('returnedAt')}</dt><dd>{fmtDate(r.returned_at)}</dd>{/if}</dl>
      <ol style="margin:0;padding-left:20px;display:grid;gap:6px"><li>{t('clause1')}</li><li>{t('clause2')}</li><li>{t('clause3')}</li><li>{t('clause4')}</li><li>{t('clause5')}</li></ol>
      <div class="grid2" style="margin-top:24px"><div style="border-top:1px solid var(--ink);padding-top:6px">{t('signLessor')}</div><div style="border-top:1px solid var(--ink);padding-top:6px">{t('signLessee')}</div></div>
    </article>
  {:else}
    <article class="doc" style="display:grid;gap:14px">
      <header class="row-line"><strong class="display" style="font-size:20px">{doc.number}</strong><span class="muted">{t('receiptDate')} {fmtDate(doc.paid_at)}</span></header>
      <p class="num" style="font-size:30px;font-weight:600">{money(doc.amount_cents)}</p>
      <dl class="kv"><dt>{t('receiptFrom')}</dt><dd>{doc.customer} {doc.document}</dd><dt>{t('lessor')}</dt><dd>{doc.company}</dd><dt>{t('receiptFor')}</dt><dd>{doc.label}</dd>
        <dt>{t('method')}</dt><dd>{t(methodKey(doc.method) as any)}</dd><dt>{t('paid')}</dt><dd class="num">{money(doc.paid_total_cents)}</dd>
        <dt>{t('receiptBalance')}</dt><dd class="num">{money(Math.max(0, doc.charge_total_cents - doc.paid_total_cents))}</dd></dl>
      <p class="muted" style="font-size:13px">{t('receiptNote')}</p>
    </article>
  {/if}
  {#snippet foot()}<button type="button" class="btn ghost" onclick={onclose}>{t('close')}</button>
    <button type="button" class="btn" onclick={() => window.print()}><Icon name="printer" />{t('print')}</button>{/snippet}
</Modal>
