<script lang="ts">
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import ContestClock from './ContestClock.svelte';
  import Icon from './Icon.svelte';
  import Sigil from './Sigil.svelte';
  import StandingsTable from './StandingsTable.svelte';
  import { createResolverDemo } from './demo';
  import { sortOrders, type Contest, type SortOrder } from './model';
  import { advanceResolver, nextReveal, startResolver, type ResolverData, type ResolverFrame, type ResolverStatus } from './resolver';
  import { resolverUI as screen } from './resolverStyles';
  import { board, revealFlashMs } from './scoreboardStyles';
  import { ui } from './styles';

  let { contest, elapsed, remaining, reducedMotion }: {
    contest: Contest | undefined;
    elapsed: number | null;
    remaining: number | null;
    reducedMotion: boolean;
  } = $props();

  let session = $state.raw<ResolverData | null>(null);
  let source = $state<'live' | 'rehearsal' | null>(null);
  let history = $state.raw<Partial<Record<SortOrder, ResolverFrame[]>>>({});
  let selected = $state<SortOrder>(0);
  let loading = $state(true);
  let message = $state('');
  let opening = $state(false);
  let request: AbortController | undefined;
  let revealTimer: ReturnType<typeof setTimeout> | undefined;

  const options = $derived(sortOrders.filter(order => session?.initial.some(team => team.sortOrder === order)));
  const frames = $derived(history[selected] ?? []);
  const frame = $derived(frames.at(-1));
  const previous = $derived(frames.at(-2));
  const last = $derived(frame?.revealed.at(-1) ?? null);
  const next = $derived(session && frame ? nextReveal(session, frame) : null);
  const lastTeam = $derived(last ? frame?.rankings.find(team => team.id === last.teamId) : undefined);
  const nextTeam = $derived(next ? frame?.rankings.find(team => team.id === next.teamId) : undefined);
  const lastProblem = $derived(last ? session?.problems.find(problem => problem.id === last.problemId) : undefined);
  const nextProblem = $derived(next ? session?.problems.find(problem => problem.id === next.problemId) : undefined);
  const step = $derived(frame?.revealed.length ?? 0);
  const total = $derived.by(() => {
    const ids = new Set(session?.initial.filter(team => team.sortOrder === selected).map(team => team.id));
    return session?.reveals.filter(item => ids.has(item.teamId)).length ?? 0;
  });
  const moves = $derived.by(() => {
    if (!previous || !frame) return {};
    const before = new Map(previous.rankings.map(team => [team.id, team.rank]));
    return Object.fromEntries(frame.rankings.map(team => [team.id, (before.get(team.id) ?? team.rank) - team.rank]));
  });

  function cancelOpening() {
    clearTimeout(revealTimer);
    revealTimer = undefined;
    opening = false;
  }

  function useData(data: ResolverData, kind: 'live' | 'rehearsal') {
    history = Object.fromEntries(sortOrders.map(order => [order, [startResolver(data, order)]]));
    selected = sortOrders.find(order => data.initial.some(team => team.sortOrder === order)) ?? 0;
    session = data;
    source = kind;
    message = '';
  }

  function rehearse() {
    cancelOpening();
    request?.abort();
    loading = false;
    useData(createResolverDemo(), 'rehearsal');
  }

  async function load() {
    cancelOpening();
    request?.abort();
    const controller = new AbortController();
    request = controller;
    loading = true;
    message = '';
    try {
      const response = await fetch('/api/resolver', { signal: controller.signal, cache: 'no-store' });
      const payload: { mode?: 'demo' | 'live'; error?: string; data?: ResolverStatus } = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(payload.error || '開榜資料載入失敗。');
      if (payload.mode === 'demo') {
        rehearse();
      } else if (payload.data?.status === 'ready') {
        useData(payload.data.data, 'live');
      } else if (payload.data?.status === 'waiting') {
        message = payload.data.message;
      } else {
        throw new Error('開榜服務回傳的資料格式不符。');
      }
    } catch (error) {
      if (!controller.signal.aborted) message = error instanceof Error ? error.message : '開榜資料載入失敗。';
    } finally {
      if (!controller.signal.aborted) loading = false;
    }
  }

  function forward() {
    if (!next || opening || loading) return;
    opening = true;
    revealTimer = setTimeout(finishOpening, reducedMotion ? revealFlashMs : revealFlashMs + 300);
  }

  function finishOpening() {
    if (!opening || !session || !frame) return;
    cancelOpening();
    history = { ...history, [selected]: [...frames, advanceResolver(session, frame)] };
  }

  function back() {
    if (opening) {
      cancelOpening();
      return;
    }
    if (frames.length < 2) return;
    history = { ...history, [selected]: frames.slice(0, -1) };
  }

  function reset() {
    cancelOpening();
    if (!session) return;
    history = { ...history, [selected]: [startResolver(session, selected)] };
  }

  function selectOrder(order: SortOrder) {
    if (order === selected) return;
    cancelOpening();
    selected = order;
  }

  function handleKey(event: KeyboardEvent) {
    if (!session || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
      (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))) return;
    if (event.code === 'Space' && next && !(event.target instanceof HTMLElement && event.target.closest('button, a'))) {
      event.preventDefault();
      forward();
    } else if (event.key === 'ArrowLeft' && (opening || frames.length > 1)) {
      event.preventDefault();
      back();
    }
  }

  onMount(() => {
    void load();
    return () => {
      cancelOpening();
      request?.abort();
    };
  });
</script>

<svelte:window onkeydown={handleKey} />

<section {...ui.hero} aria-labelledby="resolver-title">
  <Sigil />
  <div {...ui.heroContent}>
    <h1 id="resolver-title" {...ui.heroHeading}>開榜</h1>
    <p {...ui.heroName}>{session?.contestName ?? contest?.name ?? 'DOMjudge 競賽'}</p>
  </div>
  <ContestClock {contest} {elapsed} {remaining} />
</section>

<section {...screen.surface} aria-labelledby="controls-title">
  <div {...screen.toolbar}>
    <div {...screen.inline}>
      <h2 {...ui.sectionTitle} id="controls-title">{source === 'rehearsal' ? '演練' : '正式開榜'}</h2>
    </div>
    <div {...screen.inline}>
      {#if source !== 'rehearsal'}
        <button {...screen.action()} type="button" onclick={rehearse} disabled={loading}>演練</button>
      {/if}
      {#if source !== 'live'}
        <button {...screen.action(true)} type="button" onclick={load} disabled={loading}>載入正式開榜</button>
      {/if}
    </div>
  </div>

  {#if message || loading}
    <div {...screen.message} role="status">{loading ? '載入中…' : message}</div>
  {/if}

  {#if session && frame}
    <div {...screen.stage}>
      <div {...screen.scene} aria-live="polite" aria-busy={opening}>
        {#if nextTeam && (opening || !last)}
          <div {...screen.inline}>
            <span {...screen.problem}>題目 {nextProblem?.label ?? next?.problemId}</span>
            <h3 {...screen.focusTeam}>{nextTeam.name}</h3>
          </div>
        {:else if last && lastTeam}
          {#key lastTeam.id + ':' + last.problemId}
            <div in:fly={{ y: reducedMotion ? 0 : 14, duration: reducedMotion ? 0 : 320 }}>
              <div {...screen.inline}>
                <span {...screen.problem}>題目 {lastProblem?.label ?? last.problemId}</span>
                <h3 {...screen.focusTeam}>{lastTeam.name}</h3>
                <span {...screen.result(last.result.solved)}>
                  <Icon name={last.result.solved ? 'check' : 'close'} size={15} />
                  {last.result.solved ? '通過' : '未通過'}
                </span>
              </div>
              <p {...screen.sceneSub}>第 {lastTeam.rank} 名{moves[lastTeam.id] > 0 ? ' · 上升 ' + moves[lastTeam.id] + ' 名' : ''}</p>
            </div>
          {/key}
        {:else}
          <h3 {...screen.focusTeam}>無待揭曉</h3>
        {/if}
      </div>
      <div {...screen.scene}>
        <p {...screen.detail}>{!next && total ? '開榜完成' : '揭曉'} {step} ／ {total}</p>
        {#if total}
          <div {...screen.progress} role="progressbar" aria-label="開榜進度" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step}>
            <span {...screen.fill((step / total) * 100 + '%')} aria-hidden="true"></span>
          </div>
        {/if}
      </div>
    </div>

    <div {...screen.toolbar}>
      <div {...board.views} role="group" aria-label="開榜分類">
        {#each options as order (order)}
          <button {...board.choice(selected === order)} type="button" aria-pressed={selected === order} onclick={() => selectOrder(order)}>
            <span {...ui.chip(order)}>Order {order}</span>
          </button>
        {/each}
      </div>
      <div {...screen.inline}>
        <button {...screen.action()} type="button" onclick={reset} disabled={step === 0 && !opening}>重新開榜</button>
        <button {...screen.action()} type="button" onclick={back} disabled={step === 0 && !opening} aria-keyshortcuts="ArrowLeft">上一步</button>
        <button {...screen.action(true)} type="button" onclick={forward} disabled={!next || opening || loading} aria-keyshortcuts="Space">
          <Icon name="spark" size={16} />揭曉下一題
        </button>
      </div>
    </div>
  {/if}
</section>

{#if session && frame}
  <section {...board.panel} aria-labelledby="resolver-ranks">
    <div {...board.toolbar}>
      <h2 {...ui.sectionTitle} id="resolver-ranks">開榜排名</h2>
      <span {...ui.chip(selected)}>Order {selected}</span>
    </div>
    <StandingsTable groups={[{ order: null, teams: frame.rankings }]} problems={session.problems}
      {moves} {reducedMotion} sealed={Boolean(next)} spotlight={opening ? next : last ?? next}
      flashing={opening} onRevealEnd={finishOpening} />
  </section>
{/if}
