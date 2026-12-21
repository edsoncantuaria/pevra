<script lang="ts">
  import { api } from '../lib/api';
  import { validDocument } from '../lib/domain';
  import { app, act, ask, t, toast } from '../lib/store.svelte';
  import Field from '../ui/Field.svelte';
  import Icon from '../ui/Icon.svelte';
  import Menu from '../ui/Menu.svelte';
  import Modal from '../ui/Modal.svelte';

  let form = $state<{ item: any } | null>(null); let query = $state('');
  let f = $state({ name: '', document: '', email: '', phone: '', address: '' }); let errs = $state<Record<string, string>>({});
  const rows = $derived(app.customers.filter((c: any) => !query || `${c.name} ${c.document} ${c.email} ${c.phone}`.toLowerCase().includes(query.toLowerCase())));

  function open(item: any) {
    f = { name: item?.name ?? '', document: item?.document ?? '', email: item?.email ?? '', phone: item?.phone ?? '', address: item?.address ?? '' };
    errs = {}; form = { item };
  }
  $effect(() => { if (app.intent?.type === 'newCustomer') { open(null); app.intent = null; } });
  async function submit(ev: Event) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = t('errRequired');
    if (!validDocument(f.document)) e.document = t('err_invalid_document');
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = t('err_invalid_email');
    errs = e; if (Object.keys(e).length) return;
    const ok = await act(() => form!.item ? api(`/api/customers/${form!.item.id}`, { method: 'PATCH', body: f }) : api('/api/customers', { body: f }), t('customerSaved'));
    if (ok) form = null;
  }
  const archive = (c: any) => ask({ text: t('confirmArchiveCu', { name: c.name }), action: t('yesArchive'), danger: false, run: async () => {
    const ok = await act(() => api(`/api/customers/${c.id}`, { method: 'DELETE' }));
    if (ok) toast(t('archived', { name: c.name }), { action: { label: t('undo'), run: () => act(() => api(`/api/customers/${c.id}/restore`, { method: 'POST' })) } });
  } });
  const newRental = (c: any) => { app.intent = { type: 'newRental', customerId: c.id }; app.tab = 'rentals'; };
</script>

<div class="page-head"><h1>{t('customers')}</h1><button class="btn primary" onclick={() => open(null)}><Icon name="plus" />{t('newCustomer')}</button></div>
{#if app.customers.length}
  <div class="bar"><div class="grow search field"><label class="sr-only" for="cu-q">{t('searchCustomer')}</label><Icon name="search" size={16} />
    <input id="cu-q" class="input" type="search" placeholder={t('searchCustomer')} bind:value={query} /></div></div>
  <table class="rows"><thead><tr><th>{t('name')}</th><th>{t('document')}</th><th>{t('phone')}</th><th>{t('email')}</th><th></th></tr></thead><tbody>
    {#each rows as c (c.id)}
      <tr><td><strong>{c.name}</strong></td><td class="num">{c.document}</td><td class="num">{c.phone}</td><td>{c.email}</td>
        <td class="acts"><button class="btn ghost small" onclick={() => newRental(c)}>{t('newRental')}</button> <button class="btn ghost small" onclick={() => open(c)}>{t('edit')}</button>
          <Menu items={[{ label: t('archive'), run: () => archive(c), danger: true }]} /></td></tr>
    {:else}<tr><td colspan="5" class="empty">{t('noResults')}</td></tr>{/each}
  </tbody></table>
{:else}
  <div class="panel empty"><p>{t('emptyCustomers')}</p><button class="btn primary" onclick={() => open(null)}><Icon name="plus" />{t('addCustomerCta')}</button></div>
{/if}
{#if form}
  <Modal title={form.item ? t('editCustomer') : t('newCustomer')} wide onclose={() => (form = null)}>
    <form id="cu-form" onsubmit={submit} class="grid2" novalidate>
      <Field id="cu-name" label={t('name')} bind:value={f.name} error={errs.name} />
      <Field id="cu-doc" label={t('document')} bind:value={f.document} error={errs.document} inputmode="numeric" />
      <Field id="cu-email" label={t('email')} type="email" bind:value={f.email} error={errs.email} />
      <Field id="cu-phone" label={t('phone')} bind:value={f.phone} inputmode="tel" />
      <Field id="cu-addr" label={t('address')} bind:value={f.address} />
    </form>
    {#snippet foot()}<button type="button" class="btn ghost" onclick={() => (form = null)}>{t('cancel')}</button><button type="submit" form="cu-form" class="btn primary">{t('save')}</button>{/snippet}
  </Modal>
{/if}
