<script lang="ts">
  let { id, label, value = $bindable(''), type = 'text', error = '', help = '', multiline = false, inputmode, autocomplete, required = false, placeholder = '' }: {
    id: string; label: string; value?: string; type?: string; error?: string; help?: string; multiline?: boolean;
    inputmode?: 'decimal' | 'numeric' | 'email' | 'tel'; autocomplete?: any; required?: boolean; placeholder?: string;
  } = $props();
</script>
<div class="field" class:err={!!error}>
  <label class="lbl" for={id}>{label}</label>
  {#if multiline}<textarea class="input" {id} bind:value aria-invalid={!!error} {placeholder}></textarea>
  {:else}<input class="input" {id} {type} bind:value {inputmode} {autocomplete} {required} {placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} />{/if}
  {#if help && !error}<span class="help">{help}</span>{/if}
  {#if error}<span class="errmsg" id="{id}-e" role="alert">{error}</span>{/if}
</div>
