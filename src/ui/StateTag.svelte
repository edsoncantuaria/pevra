<script lang="ts">
  import { t } from '../lib/store.svelte';
  import type { Key } from '../lib/i18n';
  let { state, late = false }: { state: string; late?: boolean } = $props();
</script>
<span class="tag {state}" class:late>{t(state as Key)}</span>
