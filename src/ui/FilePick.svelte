<script lang="ts">
  import { t } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
  let { id, label, file, preview, current = '', alt = '', onpick, onremove, hint = '' }: {
    id: string; label: string; file: File | null; preview: string; current?: string; alt?: string; onpick: (f: File | null) => void; onremove?: () => void; hint?: string;
  } = $props();
  let input: HTMLInputElement;
  const shown = $derived(preview || current);
</script>
<div class="field"><span class="lbl">{label}</span>
  <div class="filepick">
    <div class="photo-drop">{#if shown}<img src={shown} {alt} />{:else}<Icon name="camera" size={24} />{/if}</div>
    <div style="display:grid;gap:8px">
      <button type="button" class="btn ghost small" onclick={() => input.click()}>{shown ? t('changePhoto') : t('choosePhoto')}</button>
      {#if current && !file && onremove}<button type="button" class="btn ghost small" onclick={onremove}>{t('removePhoto')}</button>{/if}
      <span class="muted" style="font-size:13px">{file ? file.name : t('noPhoto')}</span>
    </div>
  </div>
  <input bind:this={input} class="sr-only" {id} type="file" tabindex="-1" aria-label={label} accept="image/jpeg,image/png,image/webp"
    onchange={(e) => onpick((e.currentTarget as HTMLInputElement).files?.[0] ?? null)} />
  {#if hint}<span class="help">{hint}</span>{/if}
</div>
