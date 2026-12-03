<script lang="ts">
  import Icon from './Icon.svelte';
  import { clock, type Contest } from './model';
  import { ui } from './styles';

  let { contest, elapsed, remaining }: {
    contest: Contest | undefined;
    elapsed: number | null;
    remaining: number | null;
  } = $props();

  const finished = $derived(Boolean(contest?.endedAt) || remaining === 0);
  const status = $derived(!contest ? '等待競賽資料' : contest.frozen
    ? '封榜中 · 裁判視角'
    : finished ? '比賽已結束'
      : elapsed ? '比賽進行中' : '等待開賽');
</script>

<div {...ui.contestClock}>
  <span {...ui.clockIcon}><Icon name="hourglass" size={21} /></span>
  <div>
    <div {...ui.clockLabel}>{status}</div>
    <strong {...ui.clockValue}>{elapsed === null ? '—:—:—' : clock(elapsed)}</strong>
    {#if !finished && remaining !== null}
      <div {...ui.clockSub}>剩餘 {clock(remaining)}</div>
    {/if}
  </div>
</div>
