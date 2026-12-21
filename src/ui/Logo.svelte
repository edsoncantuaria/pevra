<script lang="ts">
  import Icon from './Icon.svelte';
  let { light = false, name = true }: { light?: boolean; name?: boolean } = $props();
</script>
<span class="brand"><span class="brand-mark" class:light><Icon name="brand" size={20} /></span>{#if name}<span class="name">Pevra</span>{/if}</span>
