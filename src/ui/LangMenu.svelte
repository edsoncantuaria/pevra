<script lang="ts">
  import { LANGS } from '../lib/i18n';
  import { app, setLang, t } from '../lib/store.svelte';
  let { dark = false }: { dark?: boolean } = $props();
  const cur = $derived(LANGS.find((l) => l.value === app.lang)!);
</script>
<div class="langs" class:dark role="radiogroup" aria-label={t('langLabel')}>
  {#each LANGS as l}
    <button type="button" role="radio" aria-checked={app.lang === l.value} aria-label={l.label} onclick={() => setLang(l.value)}>
      <img src={l.flag} alt="" width="22" height="16" />
    </button>
  {/each}
</div>
