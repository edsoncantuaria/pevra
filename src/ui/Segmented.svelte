<script lang="ts">
  let { label, value, options, onpick }: { label: string; value: string; options: { value: string; label: string }[]; onpick: (v: string) => void } = $props();
  const id = `seg-${Math.random().toString(36).slice(2, 7)}`;
</script>
<div class="field"><span class="lbl" id={id}>{label}</span>
  <div class="seg" role="radiogroup" aria-labelledby={id}>
    {#each options as o}<button type="button" role="radio" aria-checked={o.value === value} onclick={() => onpick(o.value)}>{o.label}</button>{/each}
  </div>
</div>
