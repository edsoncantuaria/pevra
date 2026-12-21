<script lang="ts">
  import { api } from '../lib/api';
  import { act, app, signOut, t } from '../lib/store.svelte';
  import Field from '../ui/Field.svelte';
  import Icon from '../ui/Icon.svelte';

  let cur = $state(''); let next = $state(''); let err = $state('');
  async function change(ev: Event) {
    ev.preventDefault(); err = '';
    if (next.length < 8) { err = t('passHint'); return; }
    const ok = await act(() => api('/api/account/password', { body: { password: cur, new_password: next } }), t('passChanged'));
    if (ok) { cur = ''; next = ''; }
  }
</script>

<div class="page-head"><h1>{t('accountTitle')}</h1></div>
<div class="panel sect" style="padding:20px;max-width:520px;margin-bottom:16px">
  <dl class="kv"><dt>{t('company')}</dt><dd>{app.user?.company}</dd><dt>{t('email')}</dt><dd>{app.user?.email}</dd></dl>
  <form onsubmit={change} style="display:grid;gap:14px" novalidate>
    <h3>{t('changePassword')}</h3>
    <Field id="ac-cur" label={t('currentPassword')} type="password" bind:value={cur} autocomplete="current-password" />
    <Field id="ac-new" label={t('newPassword')} type="password" bind:value={next} autocomplete="new-password" error={err} help={t('passHint')} />
    <div><button class="btn primary" type="submit">{t('changePassword')}</button></div>
  </form>
</div>
<div class="panel sect" style="padding:20px;max-width:520px"><h3>{t('sessionTitle')}</h3>
  <div><button class="btn ghost" onclick={signOut}><Icon name="logout" size={16} />{t('logout')}</button></div></div>
