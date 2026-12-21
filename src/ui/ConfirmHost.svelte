<script lang="ts">
  import { app, t } from '../lib/store.svelte';
  import Modal from './Modal.svelte';
</script>
{#if app.confirm}
  {@const c = app.confirm}
  <Modal title={c.action} kind="alert" onclose={() => (app.confirm = null)}>
    <p>{c.text}</p>
    {#snippet foot()}
      <button type="button" class="btn ghost" data-autofocus onclick={() => (app.confirm = null)}>{t('keep')}</button>
      <button type="button" class="btn" class:danger={c.danger !== false} onclick={() => { const run = c.run; app.confirm = null; run(); }}>{c.action}</button>
    {/snippet}
  </Modal>
{/if}
