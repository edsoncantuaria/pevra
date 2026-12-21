<script lang="ts">
  import { api } from '../lib/api';
  import { app, money, t } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';

  let days = $state('30'); let rep = $state<any>(null);
  $effect(() => {
    app.data; // recarrega quando os dados mudam
    const to = new Date(); const from = new Date(Date.now() - Number(days) * 864e5);
    api(`/api/reports?from=${from.toISOString()}&to=${to.toISOString()}`).then((r) => (rep = r)).catch(() => (rep = null));
  });
</script>

<div class="page-head"><h1>{t('reportsTitle')}</h1>
  <Segmented label={t('period')} value={days} onpick={(v) => (days = v)} options={[{ value: '7', label: t('last7') }, { value: '30', label: t('last30') }, { value: '90', label: t('last90') }]} /></div>
{#if rep}
  <div class="stat-grid">
    <div class="panel stat"><div class="v">{rep.rentals}</div><div class="k">{t('rentalsStarted')}</div></div>
    <div class="panel stat"><div class="v">{money(rep.received_cents)}</div><div class="k">{t('received')}</div></div>
    <div class="panel stat"><div class="v">{money(rep.open_cents)}</div><div class="k">{t('openTotal')}</div></div>
    <div class="panel stat"><div class="v">{money(rep.refunded_cents)}</div><div class="k">{t('refundedTotal')}</div></div>
    {#if rep.refund_due_cents > 0}<div class="panel stat"><div class="v">{money(rep.refund_due_cents)}</div><div class="k">{t('toRefund')}</div></div>{/if}
    {#if rep.late > 0}<div class="panel stat"><div class="v" style="color:var(--late)">{rep.late}</div><div class="k">{t('lateNow')}</div></div>{/if}
  </div>
  <div class="sect panel" style="padding:16px"><h3>{t('utilization')}</h3>
    {#each rep.usage as u (u.id)}
      <div class="row-line" style="flex-wrap:wrap"><span style="flex:1 1 160px">{u.name}</span><div class="meter" style="flex:1 1 100px;max-width:200px" role="img" aria-label="{Math.round(u.utilization * 100)}%"><i style="width:{Math.round(u.utilization * 100)}%"></i></div>
        <span class="num" style="min-width:110px;text-align:right">{u.rented_days} {t('rentedDays')}</span></div>
    {:else}<p class="muted">{t('reportEmpty')}</p>{/each}
  </div>
{/if}
<div class="sect panel" style="padding:16px;margin-top:16px"><h3>{t('exportTitle')}</h3>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    {#each [['reservations', 'expReservations'], ['payments', 'expPayments'], ['equipment', 'expEquipment'], ['customers', 'expCustomers']] as [k, label]}
      <a class="btn ghost" href="/api/export/{k}.csv" download><Icon name="download" size={16} />{t(label as any)}</a>{/each}
    <a class="btn ghost" href="/api/backup" download><Icon name="database" size={16} />{t('backup')}</a>
  </div>
</div>
