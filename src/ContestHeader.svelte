<script lang="ts">
  import ContestClock from './ContestClock.svelte';
  import type { Contest } from './model';
  import { ui } from './styles';

  let { title, contest, contestName }: {
    title: string;
    contest?: Contest;
    contestName?: string;
  } = $props();
</script>

<section {...ui.contestHeader} aria-labelledby="page-title">
  <div {...ui.contestIdentity}>
    <h1 id="page-title" {...ui.pageHeading}>{title}</h1>
    <p {...ui.contestName}>{contestName ?? contest?.name ?? 'DOMjudge 競賽'}</p>
  </div>
  <ContestClock {contest} />
</section>
