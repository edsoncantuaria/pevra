<script lang="ts">
  import { app, dismiss, t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
</script>
<div class="toasts" aria-live="polite">
  {#each app.toasts as x (x.id)}
    <div class="toast" class:err={x.kind === 'err'} role={x.kind === 'err' ? 'alert' : 'status'}>
      <span style="flex:1">{x.text}</span>
      {#if x.action}<button type="button" class="act" onclick={() => { x.action?.run(); dismiss(x.id); }}>{x.action.label}</button>{/if}
      <button type="button" class="x" aria-label={t('close')} onclick={() => dismiss(x.id)}><Icon name="x" size={16} /></button>
    </div>
  {/each}
</div>
