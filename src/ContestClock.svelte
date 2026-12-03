<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import { clock, type Contest } from './model';
  import { ui } from './styles';

  let { contest }: { contest?: Contest } = $props();
  let now = $state(Date.now());

  const hasStarted = $derived(contest?.hasStarted ?? (contest?.startedAt != null && now >= contest.startedAt));
  const untilStart = $derived(!hasStarted && contest?.startedAt != null
    ? Math.max(0, Math.ceil((contest.startedAt - now) / 1000))
    : null);
  const elapsed = $derived.by(() => {
    if (!hasStarted || contest?.startedAt == null) return null;
    const seconds = ((contest.endedAt ?? now) - contest.startedAt) / 1000;
    return Math.max(0, Math.min(contest.duration ?? Infinity, seconds));
  });
  const remaining = $derived(contest?.duration != null && elapsed !== null
    ? Math.max(0, contest.duration - elapsed)
    : null);

  const finished = $derived(Boolean(contest?.endedAt) || remaining === 0);
  const status = $derived.by(() => {
    if (!contest) return '等待競賽資料';
    if (!hasStarted) return untilStart ? '開賽倒數' : '等待開賽';
    if (contest.frozen) return '封榜中';
    return finished ? '比賽已結束' : '比賽進行中';
  });
  const displayTime = $derived(untilStart ?? elapsed);
  onMount(() => {
    const timer = setInterval(() => { now = Date.now(); }, 1000);
    return () => clearInterval(timer);
  });
</script>

<div {...ui.contestClock}>
  <span {...ui.clockIcon}><Icon name="hourglass" size={17} /></span>
  <div {...ui.clockReadout}>
    <div {...ui.clockLabel}>{status}</div>
    <strong {...ui.clockValue}>{displayTime === null ? '—:—:—' : clock(displayTime)}</strong>
    {#if !finished && remaining !== null}
      <div {...ui.clockSub}>剩餘 {clock(remaining)}</div>
    {/if}
  </div>
</div>
