<script lang="ts">
  import { app, signOut, t } from '../lib/store.svelte';
  import type { IconName } from '../lib/icons';
  import type { Key } from '../lib/i18n';
  import Icon from '../ui/Icon.svelte';
  import LangMenu from '../ui/LangMenu.svelte';
  import Logo from '../ui/Logo.svelte';
  import Menu from '../ui/Menu.svelte';
  import Tip from '../ui/Tip.svelte';
  import Account from './Account.svelte';
  import Billing from './Billing.svelte';
  import Board from './Board.svelte';
  import Customers from './Customers.svelte';
  import Equipment from './Equipment.svelte';
  import Rentals from './Rentals.svelte';
  import Reports from './Reports.svelte';

  type Tab = typeof app.tab;
  const NAV: { id: Tab; icon: IconName }[] = [{ id: 'board', icon: 'board' }, { id: 'equipment', icon: 'equipment' }, { id: 'customers', icon: 'customers' },
    { id: 'rentals', icon: 'rentals' }, { id: 'charges', icon: 'charges' }, { id: 'reports', icon: 'reports' }, { id: 'account', icon: 'account' }];
  const BOTTOM = NAV.filter((n) => ['board', 'rentals', 'equipment', 'charges'].includes(n.id));
  let min = $state(typeof localStorage !== 'undefined' && localStorage.getItem('pevra_side') === 'min');
  const toggle = () => { min = !min; localStorage.setItem('pevra_side', min ? 'min' : 'full'); };
</script>

<div class="shell" class:min>
  <aside class="side" aria-label={t('menuLabel')}>
    <a class="brand" href="/" onclick={(e) => { e.preventDefault(); app.tab = 'board'; }}><Logo light name={!min} /></a>
    <nav>
      {#each NAV as n}
        {#if min}
          <Tip text={t(n.id as Key)}><button class="nav-btn" aria-label={t(n.id as Key)} aria-current={app.tab === n.id ? 'page' : undefined} onclick={() => (app.tab = n.id)}><Icon name={n.icon} /></button></Tip>
        {:else}
          <button class="nav-btn" aria-current={app.tab === n.id ? 'page' : undefined} onclick={() => (app.tab = n.id)}><Icon name={n.icon} /><span class="lbl">{t(n.id as Key)}</span></button>
        {/if}
      {/each}
    </nav>
    <div class="side-foot">
      <button class="nav-btn" aria-label={min ? t('expand') : t('collapse')} aria-expanded={!min} onclick={toggle}><Icon name={min ? 'panelOpen' : 'panelClose'} /><span class="lbl">{t('collapse')}</span></button>
      <LangMenu dark /><span class="co">{app.user?.company}</span>
      <button class="nav-btn" aria-label={t('logout')} onclick={signOut}><Icon name="logout" /><span class="lbl">{t('logout')}</span></button>
    </div>
  </aside>
  <main class="main" id="main">
    {#if app.tab === 'board'}<Board />{:else if app.tab === 'equipment'}<Equipment />{:else if app.tab === 'customers'}<Customers />
    {:else if app.tab === 'rentals'}<Rentals />{:else if app.tab === 'charges'}<Billing />{:else if app.tab === 'reports'}<Reports />{:else}<Account />{/if}
  </main>
  <nav class="bottombar" aria-label={t('menuLabel')}>
    {#each BOTTOM as n}<button class="nav-btn" aria-current={app.tab === n.id ? 'page' : undefined} onclick={() => (app.tab = n.id)}><Icon name={n.icon} /><span>{t(n.id as Key)}</span></button>{/each}
    <Menu nav label={t('moreNav')} items={[{ label: t('customers'), run: () => (app.tab = 'customers') }, { label: t('reports'), run: () => (app.tab = 'reports') }, { label: t('account'), run: () => (app.tab = 'account') }, { label: t('logout'), run: signOut }]} />
  </nav>
</div>
