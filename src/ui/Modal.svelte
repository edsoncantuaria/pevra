<script module lang="ts">
  // Pilha de diálogos abertos: Esc fecha só o do topo, mesmo se o foco estiver fora do diálogo.
  const stack: (() => void)[] = [];
  if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1](); });
</script>
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';

  let { title, onclose, kind = 'modal', wide = false, children, foot }: {
    title: string; onclose: () => void; kind?: 'modal' | 'drawer' | 'alert'; wide?: boolean; children: Snippet; foot?: Snippet;
  } = $props();
  let box: HTMLElement;
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const focusables = () => Array.from(box.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not(.sr-only), textarea, [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.offsetParent !== null);

  onMount(() => {
    const back = document.activeElement as HTMLElement | null;
    (box.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[1] ?? focusables()[0])?.focus();
    document.body.style.overflow = 'hidden';
    const close = () => onclose(); stack.push(close);
    return () => { stack.splice(stack.indexOf(close), 1); if (!stack.length) document.body.style.overflow = ''; back?.focus?.(); };
  });
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') return;
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
</script>

<div class="scrim" class:drawer-wrap={kind === 'drawer'} role="presentation" onkeydown={key}
  onmousedown={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div bind:this={box} class={kind === 'drawer' ? 'drawer' : 'modal'} class:wide role={kind === 'alert' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={titleId}>
    <div class="modal-head">
      <h2 id={titleId}>{title}</h2>
      <button type="button" class="btn ghost icon-only small" aria-label={t('close')} onclick={onclose}><Icon name="x" /></button>
    </div>
    <div class="modal-body">{@render children()}</div>
    {#if foot}<div class="modal-foot">{@render foot()}</div>{/if}
  </div>
</div>
