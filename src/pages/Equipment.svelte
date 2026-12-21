<script lang="ts">
  import { api } from '../lib/api';
  import { app, act, ask, money, t, toast } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  import Menu from '../ui/Menu.svelte';
  import StateTag from '../ui/StateTag.svelte';
  import Thumb from '../ui/Thumb.svelte';
  import EquipmentForm from './EquipmentForm.svelte';

  let form = $state<{ item: any } | null>(null);
  let query = $state('');
  const rows = $derived(app.data.equipment.filter((e: any) => !query || `${e.name} ${e.serial} ${e.category}`.toLowerCase().includes(query.toLowerCase())));

  $effect(() => {
    const i = app.intent;
    if (i?.type === 'newEquipment') { form = { item: null }; app.intent = null; }
    else if (i?.type === 'editEquipment') { form = { item: app.data.equipment.find((e: any) => e.id === i.id) ?? null }; app.intent = null; }
  });
  const archive = (e: any) => ask({ text: t('confirmArchiveEq', { name: e.name }), action: t('yesArchive'), danger: false, run: async () => {
    const ok = await act(() => api(`/api/equipment/${e.id}`, { method: 'DELETE' }));
    if (ok) toast(t('archived', { name: e.name }), { action: { label: t('undo'), run: () => act(() => api(`/api/equipment/${e.id}/restore`, { method: 'POST' })) } });
  } });
  const toggleShop = (e: any) => act(() => api(`/api/equipment/${e.id}`, { method: 'PATCH', body: { status: e.manual_status === 'oficina' ? 'galpao' : 'oficina' } }));
</script>

<div class="page-head"><h1>{t('equipment')}</h1><button class="btn primary" onclick={() => (form = { item: null })}><Icon name="plus" />{t('newEquipment')}</button></div>
{#if app.data.equipment.length}
  <div class="bar"><div class="grow search field"><label class="sr-only" for="eq-q">{t('searchEquip')}</label><Icon name="search" size={16} />
    <input id="eq-q" class="input" type="search" placeholder={t('searchEquip')} bind:value={query} /></div></div>
  <table class="rows"><thead><tr><th>{t('equipmentLbl')}</th><th>{t('category')}</th><th class="r">{t('daily')}</th><th class="r">{t('deposit')}</th><th>{t('stateLbl')}</th><th></th></tr></thead><tbody>
    {#each rows as e (e.id)}
      <tr><td><div class="who"><Thumb url={e.photo_url} name={e.name} /><div><strong>{e.name}</strong><small>{e.serial}</small></div></div></td>
        <td>{e.category}</td><td class="r num">{money(e.daily_cents)}</td><td class="r num">{money(e.deposit_cents)}</td><td><StateTag state={e.status} /></td>
        <td class="acts"><button class="btn ghost small" onclick={() => (form = { item: e })}>{t('edit')}</button>
          <Menu items={[{ label: e.manual_status === 'oficina' ? t('workshopOff') : t('workshopOn'), run: () => toggleShop(e) }, { label: t('archive'), run: () => archive(e), danger: true }]} /></td></tr>
    {:else}<tr><td colspan="6" class="empty">{t('emptyFiltered')}</td></tr>{/each}
  </tbody></table>
{:else}
  <div class="panel empty"><p>{t('emptyBoard')}</p><button class="btn primary" onclick={() => (form = { item: null })}><Icon name="plus" />{t('addEquipmentCta')}</button></div>
{/if}
{#if form}<EquipmentForm item={form.item} onclose={() => (form = null)} />{/if}
