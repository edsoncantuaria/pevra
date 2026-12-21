<script lang="ts">
  import { t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
  type Item = { label: string; run: () => void; danger?: boolean };
  let { items, label = '', nav = false }: { items: Item[]; label?: string; nav?: boolean } = $props();
  let open = $state(false); let root: HTMLElement;
  $effect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!root.contains(e.target as Node)) open = false; };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  });
  function key(e: KeyboardEvent) {
    const els = Array.from(root.querySelectorAll<HTMLElement>('[role=menuitem]'));
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { open = false; root.querySelector<HTMLElement>('.btn')?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[Math.min(els.length - 1, i + 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[Math.max(0, i - 1)]?.focus(); }
  }
</script>
<div class="combo" bind:this={root} style={nav ? "" : "display:inline-block"}>
  {#if nav}<button type="button" class="nav-btn" aria-haspopup="menu" aria-expanded={open} onclick={() => (open = !open)}><Icon name="more" /><span>{label}</span></button>
  {:else}<button type="button" class="btn ghost small icon-only" aria-haspopup="menu" aria-expanded={open} aria-label={label || t('more')} onclick={() => (open = !open)}><Icon name="more" /></button>{/if}
  {#if open}
    <div class="pop right" role="menu" tabindex="-1" onkeydown={key}>
      {#each items as it}
        <button type="button" role="menuitem" class="opt" class:danger={it.danger} onclick={() => { open = false; it.run(); }}>{it.label}</button>
      {/each}
    </div>
  {/if}
</div>
