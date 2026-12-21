<script lang="ts">
  import { t } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  let open = $state<number | null>(0);
  const items = [['q1', 'a1'], ['q2', 'a2'], ['q3', 'a3'], ['q4', 'a4']] as const;
</script>
<section class="faq" id="faq" aria-labelledby="faq-h"><h2 id="faq-h">{t('faqTitle')}</h2>
  <div>{#each items as [q, a], i}
    <div class="faq-item"><h3><button type="button" aria-expanded={open === i} aria-controls="faq-a{i}" id="faq-q{i}" onclick={() => (open = open === i ? null : i)}>
      <span>{t(q)}</span><span class="chev" class:open={open === i}><Icon name="chevronDown" /></span></button></h3>
      <div id="faq-a{i}" role="region" aria-labelledby="faq-q{i}" class="faq-a" class:open={open === i} hidden={open !== i}><p>{t(a)}</p></div></div>
  {/each}</div>
</section>
