<script lang="ts">
  import { ICONS, type IconName } from '../lib/icons';
  let { name, size = 18 }: { name: IconName; size?: number } = $props();
</script>
<span class="icon" style="width:{size}px;height:{size}px" aria-hidden="true">{@html ICONS[name]}</span>
