<script lang="ts">
  import { t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';

  type Opt = { value: string; label: string };
  let { id, label, value, options, onpick, searchable = false, error = '', hideLabel = false }: {
    id: string; label: string; value: string; options: Opt[]; onpick: (v: string) => void; searchable?: boolean; error?: string; hideLabel?: boolean;
  } = $props();
  let open = $state(false); let q = $state(''); let root: HTMLElement;
  const shown = $derived(options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase())));
  const current = $derived(options.find((o) => o.value === value));

  $effect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!root.contains(e.target as Node)) open = false; };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  });
  function listKey(e: KeyboardEvent) {
    const items = Array.from(root.querySelectorAll<HTMLElement>('[role=option]'));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.stopPropagation(); open = false; root.querySelector<HTMLElement>('.combo-btn')?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? root.querySelector<HTMLElement>('.combo-search') : items[i - 1])?.focus(); }
  }
  function pick(v: string) { onpick(v); open = false; q = ''; root.querySelector<HTMLElement>('.combo-btn')?.focus(); }
</script>

<div class="field" class:err={!!error}>
  <span class="lbl" class:sr-only={hideLabel} id="{id}-l">{label}</span>
  <div class="combo" bind:this={root}>
    <button type="button" class="combo-btn" {id} aria-haspopup="listbox" aria-expanded={open} aria-labelledby="{id}-l {id}"
      onclick={() => (open = !open)} onkeydown={(e) => { if (e.key === 'ArrowDown') { open = true; e.preventDefault(); } }}>
      <span>{current?.label ?? t('selectHint')}</span><span class="chev"><Icon name="chevronDown" size={16} /></span>
    </button>
    {#if open}
      <div class="pop" role="presentation" onkeydown={listKey}>
        {#if searchable}<input class="input combo-search" aria-label={t('all')} bind:value={q} data-autofocus
          onkeydown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); root.querySelector<HTMLElement>('[role=option]')?.focus(); } }} />{/if}
        <div role="listbox" aria-labelledby="{id}-l">
          {#each shown as o}
            <button type="button" role="option" class="opt" aria-selected={o.value === value} onclick={() => pick(o.value)}>
              <span class="tick">{#if o.value === value}<Icon name="check" size={16} />{/if}</span>{o.label}
            </button>
          {:else}<p class="muted" style="padding:8px 10px">{t('noResults')}</p>{/each}
        </div>
      </div>
    {/if}
  </div>
  {#if error}<span class="errmsg" role="alert">{error}</span>{/if}
</div>
