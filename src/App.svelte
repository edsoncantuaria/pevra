<script lang="ts">
  import { onMount } from 'svelte';
  import { app, boot, setLang, t } from './lib/store.svelte';
  import Auth from './pages/Auth.svelte';
  import Landing from './pages/Landing.svelte';
  import Shell from './pages/Shell.svelte';
  import ConfirmHost from './ui/ConfirmHost.svelte';
  import Toasts from './ui/Toasts.svelte';

  let view = $state<'landing' | 'auth'>('landing');
  let mode = $state<'login' | 'register' | 'forgot' | 'reset'>('register');
  let resetToken = $state('');
  onMount(async () => {
    setLang(app.lang);
    const q = new URLSearchParams(location.search);
    if (q.get('reset')) { resetToken = q.get('reset') || ''; mode = 'reset'; view = 'auth'; }
    await boot();
  });
  const go = (m: typeof mode) => { mode = m; view = 'auth'; };
</script>

{#if !app.booted}<p class="sr-only" role="status">{t('loading')}</p>
{:else if app.user}<Shell />
{:else if view === 'auth'}<Auth bind:mode {resetToken} onback={() => (view = 'landing')} />
{:else}<Landing onstart={() => go('register')} onlogin={() => go('login')} />{/if}
<Toasts /><ConfirmHost />
