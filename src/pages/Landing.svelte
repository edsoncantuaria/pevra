<script lang="ts">
  import { t } from '../lib/store.svelte';
  import type { IconName } from '../lib/icons';
  import Faq from '../landing/Faq.svelte';
  import Proof from '../landing/Proof.svelte';
  import Icon from '../ui/Icon.svelte';
  import LangMenu from '../ui/LangMenu.svelte';
  import Logo from '../ui/Logo.svelte';

  let { onstart, onlogin }: { onstart: () => void; onlogin: () => void } = $props();
  const feats: [IconName, 'f1t' | 'f2t' | 'f3t' | 'f4t' | 'f5t', 'f1d' | 'f2d' | 'f3d' | 'f4d' | 'f5d'][] = [
    ['board', 'f1t', 'f1d'], ['rentals', 'f2t', 'f2d'], ['charges', 'f3t', 'f3d'], ['wrench', 'f4t', 'f4d'], ['reports', 'f5t', 'f5d']];
  let root: HTMLElement;
  $effect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const els = root.querySelectorAll<HTMLElement>('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  });
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
</script>

<div class="land" bind:this={root}>
  <header class="land-top">
    <Logo />
    <nav class="land-nav" aria-label={t('menuLabel')}><button onclick={() => go('recursos')}>{t('navFeatures')}</button><button onclick={() => go('faq')}>{t('navFaq')}</button></nav>
    <span class="grow"></span><LangMenu /><button class="btn ghost" onclick={onlogin}>{t('login')}</button>
  </header>
  <main>
    <section class="hero">
      <div class="hero-copy"><h1>{t('tagline')}</h1><p class="lead">{t('sub')}</p>
        <div><button class="btn primary big" onclick={onstart}>{t('register')}<Icon name="arrowRight" size={18} /></button></div></div>
      <figure class="hero-photo">
        <picture><source media="(max-width: 720px)" srcset="/img/hero-720.jpg" /><img src="/img/hero-1400.jpg" width="1400" height="1092" alt={t('heroAlt')} fetchpriority="high" /></picture>
        <figcaption>{t('heroCaption')}</figcaption>
      </figure>
    </section>
    <div data-reveal><Proof /></div>
    <section class="feats" id="recursos" aria-labelledby="feat-h" data-reveal><h2 id="feat-h">{t('featTitle')}</h2>
      <dl>{#each feats as [ic, ti, de]}<div class="feat"><dt><Icon name={ic} size={20} />{t(ti)}</dt><dd>{t(de)}</dd></div>{/each}</dl></section>
    <section class="limits" aria-labelledby="lim-h" data-reveal><h2 id="lim-h">{t('limitsTitle')}</h2><p>{t('limits')}</p></section>
    <div data-reveal><Faq /></div>
  </main>
  <footer class="land-foot"><Logo light /><p>{t('footerNote')}</p><button class="btn ghost" onclick={onlogin}>{t('login')}</button></footer>
</div>
