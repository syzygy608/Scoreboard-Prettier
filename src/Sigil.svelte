<script lang="ts">
  import Icon from './Icon.svelte';
  import { ui } from './styles';
</script>

<span {...ui.sigil} aria-hidden="true">
  <span {...ui.sigilInner}>
    <Icon name="sigil" size={134} />
  </span>
</span>
