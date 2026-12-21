<script lang="ts">
  import { api } from '../lib/api';
  import { app, boot, errText, t, toast } from '../lib/store.svelte';
  import Field from '../ui/Field.svelte';
  import Icon from '../ui/Icon.svelte';
  import LangMenu from '../ui/LangMenu.svelte';
  import Logo from '../ui/Logo.svelte';

  let { mode = $bindable('login'), resetToken = '', onback }: { mode: 'login' | 'register' | 'forgot' | 'reset'; resetToken?: string; onback: () => void } = $props();
  let f = $state({ company: '', email: '', password: '' }); let errs = $state<Record<string, string>>({}); let show = $state(false); let busy = $state(false);
  const title = $derived(mode === 'register' ? t('authRegister') : mode === 'login' ? t('authLogin') : mode === 'forgot' ? t('authForgot') : t('authReset'));

  async function submit(ev: Event) {
    ev.preventDefault(); const e: Record<string, string> = {};
    if (mode === 'register' && !f.company.trim()) e.company = t('errRequired');
    if (mode !== 'reset' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = t('err_invalid_email');
    if (mode !== 'forgot' && f.password.length < (mode === 'login' ? 1 : 8)) e.password = mode === 'login' ? t('errRequired') : t('passHint');
    errs = e; if (Object.keys(e).length) return;
    busy = true;
    try {
      if (mode === 'register' || mode === 'login') { await api(`/api/auth/${mode}`, { body: f }); await boot(); }
      else if (mode === 'forgot') { await api('/api/auth/forgot', { body: { email: f.email } }); toast(t('resetSent')); }
      else { await api('/api/auth/reset', { body: { token: resetToken, password: f.password } }); toast(t('resetDone')); history.replaceState(null, '', '/'); mode = 'login'; f.password = ''; }
    } catch (err) { toast(errText(err), { kind: 'err' }); } finally { busy = false; }
  }
</script>

<div class="auth-wrap">
  <div class="auth-form">
    <div class="auth-top"><LangMenu /></div>
    <button class="btn ghost small" style="justify-self:start;border:0" onclick={onback}><Logo /></button>
    <form onsubmit={submit} novalidate>
      <h1>{title}</h1>
      {#if mode === 'register'}<Field id="au-co" label={t('company')} bind:value={f.company} error={errs.company} autocomplete="organization" />{/if}
      {#if mode !== 'reset'}<Field id="au-email" label={t('email')} type="email" bind:value={f.email} error={errs.email} autocomplete="email" />{/if}
      {#if mode !== 'forgot'}
        <div style="position:relative"><Field id="au-pass" label={mode === 'reset' ? t('newPassword') : t('password')} type={show ? 'text' : 'password'} bind:value={f.password} error={errs.password}
          autocomplete={mode === 'login' ? 'current-password' : 'new-password'} help={mode === 'login' ? '' : t('passHint')} />
          <button type="button" class="btn ghost small icon-only" style="position:absolute;right:2px;top:24px;border:0" aria-label={show ? t('hidePass') : t('showPass')} aria-pressed={show} onclick={() => (show = !show)}><Icon name={show ? 'eyeOff' : 'eye'} /></button></div>
      {/if}
      <button class="btn primary" type="submit" disabled={busy}>{mode === 'register' ? t('register') : mode === 'login' ? t('login') : mode === 'forgot' ? t('resetSend') : t('resetDo')}</button>
      <div style="display:grid;gap:4px">
        {#if mode === 'login'}<button type="button" class="btn ghost small" onclick={() => (mode = 'forgot')}>{t('forgot')}</button><button type="button" class="btn ghost small" onclick={() => (mode = 'register')}>{t('noAccount')}</button>{/if}
        {#if mode === 'register'}<button type="button" class="btn ghost small" onclick={() => (mode = 'login')}>{t('haveAccount')}</button>{/if}
        {#if mode === 'forgot' || mode === 'reset'}<button type="button" class="btn ghost small" onclick={() => (mode = 'login')}>{t('backLogin')}</button>{/if}
      </div>
    </form>
  </div>
  <aside class="auth-side"><Logo light /><h2>{t('tagline')}</h2>
    <ul><li><Icon name="board" />{t('authSide1')}</li><li><Icon name="fileDown" />{t('authSide2')}</li><li><Icon name="undo" />{t('authSide3')}</li></ul></aside>
</div>
