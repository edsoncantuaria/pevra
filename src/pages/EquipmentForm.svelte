<script lang="ts">
  import { api } from '../lib/api';
  import { parseMoney } from '../lib/format';
  import { act, ask, t } from '../lib/store.svelte';
  import FilePick from '../ui/FilePick.svelte';
  import Field from '../ui/Field.svelte';
  import Modal from '../ui/Modal.svelte';
  import Segmented from '../ui/Segmented.svelte';

  let { item = null, onclose }: { item?: any; onclose: () => void } = $props();
  let f = $state({ name: item?.name ?? '', category: item?.category ?? '', serial: item?.serial ?? '', daily: item ? String(item.daily_cents / 100) : '',
    deposit: item ? String(item.deposit_cents / 100) : '', status: item?.manual_status === 'oficina' ? 'oficina' : 'galpao', notes: item?.notes ?? '' });
  let file = $state<File | null>(null); let preview = $state(''); let current = $state(item?.photo_url ?? '');
  let errs = $state<Record<string, string>>({});

  function pick(next: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    file = next; preview = next ? URL.createObjectURL(next) : '';
  }
  function validate() {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = t('errRequired');
    const daily = parseMoney(f.daily); if (!(daily > 0)) e.daily = t('errMoney');
    if (f.deposit.trim() && !(parseMoney(f.deposit) >= 0)) e.deposit = t('errMoney');
    errs = e; return Object.keys(e).length === 0;
  }
  async function submit(ev: Event) {
    ev.preventDefault(); if (!validate()) return;
    const payload = { name: f.name, category: f.category, serial: f.serial, notes: f.notes, status: f.status,
      daily_cents: parseMoney(f.daily), deposit_cents: f.deposit.trim() ? parseMoney(f.deposit) : 0 };
    const ok = await act(async () => {
      const id = item ? (await api(`/api/equipment/${item.id}`, { method: 'PATCH', body: payload }), item.id) : (await api('/api/equipment', { body: payload })).id;
      if (file) { const form = new FormData(); form.append('photo', file); await api(`/api/equipment/${id}/photo`, { form }); }
      return true;
    }, t('equipSaved'));
    if (ok) onclose();
  }
  const removePhoto = () => ask({ text: t('confirmRemovePhoto'), action: t('yesRemove'), run: () => act(async () => { await api(`/api/equipment/${item.id}/photo`, { method: 'DELETE' }); current = ''; }) });
</script>

<Modal title={item ? t('editEquipment') : t('newEquipment')} wide {onclose}>
  <form id="eq-form" onsubmit={submit} style="display:grid;gap:16px">
    <div class="grid2">
      <Field id="eq-name" label={t('name')} bind:value={f.name} error={errs.name} />
      <Field id="eq-cat" label={t('category')} bind:value={f.category} />
      <Field id="eq-serial" label={t('serial')} bind:value={f.serial} />
      <Field id="eq-daily" label={t('daily')} bind:value={f.daily} inputmode="decimal" error={errs.daily} />
      <Field id="eq-dep" label={t('deposit')} bind:value={f.deposit} inputmode="decimal" error={errs.deposit} />
      <Segmented label={t('stateLbl')} value={f.status} onpick={(v) => (f.status = v)} options={[{ value: 'galpao', label: t('galpao') }, { value: 'oficina', label: t('oficina') }]} />
    </div>
    <Field id="eq-notes" label={t('notes')} bind:value={f.notes} multiline />
    <FilePick id="eq-photo" label={t('photo')} {file} {preview} {current} alt="{t('photoAlt')} {f.name}" onpick={pick} onremove={item ? removePhoto : undefined} hint={t('photoHint')} />
  </form>
  {#snippet foot()}
    <button type="button" class="btn ghost" onclick={onclose}>{t('cancel')}</button>
    <button type="submit" form="eq-form" class="btn primary">{t('save')}</button>
  {/snippet}
</Modal>
