<script lang="ts">
  import { app, fmtDate, money, t } from '../lib/store.svelte';
  import Combobox from '../ui/Combobox.svelte';
  import Icon from '../ui/Icon.svelte';
  import StateTag from '../ui/StateTag.svelte';
  import Thumb from '../ui/Thumb.svelte';
  import NewRental from './NewRental.svelte';
  import RentalDrawer from './RentalDrawer.svelte';

  let openId = $state<string | null>(null);
  let creating = $state<null | { equipmentId?: string; day?: string; customerId?: string }>(null);
  let status = $state('active'); let query = $state('');
  $effect(() => {
    const i = app.intent;
    if (i?.type === 'rental') { openId = i.id; app.intent = null; }
    else if (i?.type === 'newRental') { creating = { equipmentId: i.equipmentId, day: i.day, customerId: i.customerId }; app.intent = null; }
  });
  const rows = $derived([...app.data.reservations].reverse().filter((r: any) => {
    const q = query.trim().toLowerCase();
    const okStatus = status === 'all' || (status === 'active' ? ['reservada', 'retirada'].includes(r.status) : r.status === status);
    return okStatus && (!q || `${r.contract_number} ${r.equipment_name} ${r.customer_name}`.toLowerCase().includes(q));
  }));
  const isLate = (r: any) => r.status === 'retirada' && new Date(r.ends_at) < new Date();
  const statusOpts = $derived([{ value: 'active', label: `${t('reservada')} / ${t('rua')}` }, { value: 'all', label: t('all') },
    ...['devolvida', 'cancelada'].map((s) => ({ value: s, label: t(s as any) }))]);
</script>

<div class="page-head"><h1>{t('rentals')}</h1>
  {#if app.data.equipment.length}<button class="btn primary" onclick={() => (creating = {})}><Icon name="plus" />{t('newRental')}</button>{/if}</div>
{#if app.data.reservations.length}
  <div class="bar"><div class="grow search field"><label class="sr-only" for="rn-q">{t('searchEquip')}</label><Icon name="search" size={16} />
    <input id="rn-q" class="input" type="search" placeholder={t('searchEquip')} bind:value={query} /></div>
    <div style="min-width:220px"><Combobox id="rn-st" label={t('stateLbl')} value={status} onpick={(v) => (status = v)} options={statusOpts} /></div></div>
  <table class="rows"><thead><tr><th>{t('contract')}</th><th>{t('equipmentLbl')}</th><th>{t('customerLbl')}</th><th>{t('period')}</th><th class="r">{t('totalLbl')}</th><th>{t('stateLbl')}</th></tr></thead><tbody>
    {#each rows as r (r.id)}
      <tr class="click" onclick={() => (openId = r.id)}>
        <td class="num"><button class="btn ghost small" style="border:0;padding:0;min-height:0" onclick={(e) => { e.stopPropagation(); openId = r.id; }}>{r.contract_number}</button></td>
        <td><div class="who"><Thumb size="s" url={r.equipment_photo_url} name={r.equipment_name} /><strong>{r.equipment_name}</strong></div></td>
        <td>{r.customer_name}</td><td class="num">{fmtDate(r.starts_at)} → {fmtDate(r.ends_at)}</td><td class="r num">{money((r.rent_final_cents ?? r.total_cents) + (r.status === 'devolvida' ? r.deposit_applied_cents : r.deposit_cents))}</td>
        <td><StateTag state={isLate(r) ? 'atrasado' : r.status === 'retirada' ? 'rua' : r.status} /></td></tr>
    {:else}<tr><td colspan="6" class="empty">{t('noResults')}</td></tr>{/each}
  </tbody></table>
{:else}
  <div class="panel empty"><p>{t('emptyRentals')}</p>
    {#if app.data.equipment.length}<button class="btn primary" onclick={() => (creating = {})}><Icon name="plus" />{t('bookEquipmentCta')}</button>
    {:else}<button class="btn primary" onclick={() => { app.intent = { type: 'newEquipment' }; app.tab = 'equipment'; }}><Icon name="plus" />{t('addEquipmentCta')}</button>{/if}</div>
{/if}
{#if openId}<RentalDrawer id={openId} onclose={() => (openId = null)} />{/if}
{#if creating}<NewRental {...creating} onclose={(id) => { creating = null; if (id) openId = id; }} />{/if}
