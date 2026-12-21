<script lang="ts">
  import Icon from './Icon.svelte';
  import { t } from '../lib/store.svelte';
  let { url, name, size = 'm' }: { url?: string | null; name: string; size?: 's' | 'm' } = $props();
</script>
{#if url}<img class="thumb" style={size === 's' ? 'width:40px;height:30px' : ''} src={url} alt="{t('photoAlt')} {name}" loading="lazy" />
{:else}<span class="thumb ph" style={size === 's' ? 'width:40px;height:30px' : ''} role="img" aria-label={t('noPhotoShort')}><Icon name="equipment" size={18} /></span>{/if}
