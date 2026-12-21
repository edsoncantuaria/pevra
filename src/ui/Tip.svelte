<script lang="ts">
  import type { Snippet } from 'svelte';
  let { text, below = false, children }: { text: string; below?: boolean; children: Snippet } = $props();
  let show = $state(false);
</script>
<span class="tip" role="presentation" onmouseenter={() => (show = true)} onmouseleave={() => (show = false)} onfocusin={() => (show = true)} onfocusout={() => (show = false)}>
  {@render children()}
  {#if show}<span class="tip-bubble" class:below role="tooltip">{text}</span>{/if}
</span>
