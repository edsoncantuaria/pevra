<script lang="ts">
  import Icon from './Icon.svelte';
  let { label, checked, onchange }: { label: string; checked: boolean; onchange: (v: boolean) => void } = $props();
</script>
<button type="button" class="check" role="checkbox" aria-checked={checked} onclick={() => onchange(!checked)}>
  <span class="box"><Icon name="check" size={14} /></span><span>{label}</span>
</button>
