<script lang="ts">
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import ContestHeader from './ContestHeader.svelte';
  import Icon from './Icon.svelte';
  import StandingsTable from './StandingsTable.svelte';
  import { fetchDashboard } from './dashboardApi';
  import { createResolverDemo } from './demo';
  import { sortOrders, type Contest, type SortOrder } from './model';
  import { rankChanges } from './ranking';
  import { advanceResolver, nextReveal, startResolver, type ResolverData, type ResolverFrame, type ResolverStatus } from './resolver';
  import { resolverUI as screen } from './resolverStyles';
  import { board, revealFlashMs } from './scoreboardStyles';
  import { ui } from './styles';

  type PresentationFrame = ResolverFrame & { showingFinal?: true };

  let { contest, reducedMotion, pin }: {
    contest: Contest | undefined;
    reducedMotion: boolean;
    pin: string;
  } = $props();

  let session = $state.raw<ResolverData | null>(null);
  let source = $state<'live' | 'rehearsal' | null>(null);
  let history = $state.raw<Partial<Record<SortOrder, PresentationFrame[]>>>({});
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
  const showingFinal = $derived(Boolean(frame?.showingFinal));
  const last = $derived(showingFinal ? null : frame?.revealed.at(-1) ?? null);
  const next = $derived(session && frame ? nextReveal(session, frame) : null);
  const showingNext = $derived(Boolean(next && (opening || !last)));
  const displayedReveal = $derived(showingNext ? next : last);
  const displayTeam = $derived(displayedReveal ? frame?.rankings.find(team => team.id === displayedReveal.teamId) : undefined);
  const displayProblem = $derived(displayedReveal
    ? session?.problems.find(problem => problem.id === displayedReveal.problemId)?.label ?? displayedReveal.problemId
    : undefined);
  const step = $derived(frame?.revealed.length ?? 0);
  const canAdvance = $derived(Boolean(frame) && !showingFinal && !opening && !loading);
  const canBack = $derived(!loading && (opening || frames.length > 1));
  const total = $derived.by(() => {
    const ids = new Set(session?.initial.filter(team => team.sortOrder === selected).map(team => team.id));
    return session?.reveals.filter(item => ids.has(item.teamId)).length ?? 0;
  });
  const moves = $derived(previous && frame && !showingFinal ? rankChanges(previous.rankings, frame.rankings) : {});

  function replaceFrames(nextFrames: PresentationFrame[]) {
    history = { ...history, [selected]: nextFrames };
  }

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
      const payload = await fetchDashboard<ResolverStatus>('/api/resolver', controller.signal, '開榜資料載入失敗。', {
        headers: { 'x-resolver-pin': pin },
      });
      if (controller.signal.aborted) return;
      if (payload?.mode === 'demo') {
        rehearse();
      } else if (payload?.data?.status === 'ready') {
        useData(payload.data.data, 'live');
      } else if (payload?.data?.status === 'waiting') {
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
    if (!canAdvance || !frame || !session) return;
    if (!next) {
      const finalFrame: PresentationFrame = {
        ...frame,
        rankings: session.final.filter(team => team.sortOrder === selected),
        showingFinal: true,
      };
      replaceFrames([...frames, finalFrame]);
      return;
    }
    opening = true;
    revealTimer = setTimeout(finishOpening, reducedMotion ? revealFlashMs : revealFlashMs + 300);
  }

  function finishOpening() {
    if (!opening || !session || !frame || !next) return;
    cancelOpening();
    replaceFrames([...frames, advanceResolver(session, frame, next)]);
  }

  function back() {
    if (!canBack) return;
    if (opening) {
      cancelOpening();
      return;
    }
    replaceFrames(frames.slice(0, -1));
  }

  function reset() {
    if (!session || !canBack) return;
    cancelOpening();
    replaceFrames([startResolver(session, selected)]);
  }

  function selectOrder(order: SortOrder) {
    if (order === selected || loading) return;
    cancelOpening();
    selected = order;
  }

  function handleKey(event: KeyboardEvent) {
    if (!session || loading || event.defaultPrevented || event.isComposing || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, select, textarea, [contenteditable], [data-standings-scroll]')) return;

    if (canAdvance && (event.key === 'ArrowRight' || (event.code === 'Space' && !target?.closest('button, a')))) {
      event.preventDefault();
      forward();
    } else if (event.key === 'ArrowLeft' && canBack) {
      event.preventDefault();
      back();
    } else if (event.key === 'Escape' && opening) {
      event.preventDefault();
      cancelOpening();
    } else if (event.key === '0' || event.key === '1') {
      const order = event.key === '0' ? 0 : 1;
      if (options.includes(order)) {
        event.preventDefault();
        selectOrder(order);
      }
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

<ContestHeader title="開榜" {contest} contestName={session?.contestName} />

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
      <div {...screen.scene} aria-live="polite" aria-busy={opening} data-resolver-status>
        {#key [displayTeam?.id, displayProblem, showingNext, showingFinal].join(':')}
          <div {...screen.sceneContent} in:fly={{ y: reducedMotion ? 0 : 10, duration: reducedMotion ? 0 : 240 }}>
            <div {...screen.sceneLabels}>
              {#if displayProblem}<span {...screen.problem} title={displayProblem}>題目 {displayProblem}</span>{/if}
              {#if !showingNext && last}
                <span {...screen.result(last.result.solved)}>
                  <Icon name={last.result.solved ? 'check' : 'close'} size={15} />
                  {last.result.solved ? '通過' : '未通過'}
                </span>
              {/if}
            </div>
            <h3 {...screen.focusTeam} title={displayTeam?.name}>
              {showingFinal ? '開榜完成' : displayTeam?.name ?? '無待揭曉'}
            </h3>
            {#if showingNext}
              <p {...screen.sceneSub}>{opening ? '揭曉中…' : '待揭曉'}</p>
            {:else if displayTeam}
              <p {...screen.sceneSub}>第 {displayTeam.rank} 名{moves[displayTeam.id] > 0 ? ' · 上升 ' + moves[displayTeam.id] + ' 名' : ''}</p>
            {/if}
          </div>
        {/key}
      </div>
      <div {...screen.scene}>
        <p {...screen.detail}>揭曉 {step} ／ {total}</p>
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
          <button {...board.choice(selected === order)} type="button" aria-pressed={selected === order} aria-keyshortcuts={String(order)} onclick={() => selectOrder(order)}>
            <span {...ui.chip(order)}>Order {order}</span>
          </button>
        {/each}
      </div>
      <div {...screen.inline}>
        <button {...screen.action(false, !canBack)} type="button" onclick={reset} aria-disabled={!canBack}>重新開榜</button>
        <button {...screen.action(false, !canBack)} type="button" onclick={back} aria-disabled={!canBack} aria-keyshortcuts="ArrowLeft">上一步</button>
        <button {...screen.action(true, !canAdvance)} type="button" onclick={forward} aria-disabled={!canAdvance} aria-keyshortcuts="Space ArrowRight">
          <Icon name={next ? 'spark' : 'rank'} size={16} />{next ? '揭曉下一題' : '顯示最終排名'}
        </button>
      </div>
    </div>
    <p {...screen.shortcuts}>
      <kbd {...screen.key}>空白鍵</kbd> 或 <kbd {...screen.key}>→</kbd> 下一步
      <kbd {...screen.key}>←</kbd> 上一步
      <kbd {...screen.key}>Esc</kbd> 取消揭曉
      {#if options.length > 1}<kbd {...screen.key}>0</kbd>／<kbd {...screen.key}>1</kbd> 切換分類{/if}
    </p>
  {/if}
</section>

{#if session && frame}
  <section {...board.panel} aria-labelledby="resolver-ranks">
    <div {...board.toolbar}>
      <h2 {...ui.sectionTitle} id="resolver-ranks">{showingFinal ? '最終排名' : '開榜排名'}</h2>
      <span {...ui.chip(selected)}>Order {selected}</span>
    </div>
    <StandingsTable groups={[{ order: null, teams: frame.rankings }]} problems={session.problems}
      {moves} {reducedMotion} mode={next ? 'resolving' : 'live'} spotlight={showingFinal ? null : opening ? next : last ?? next}
      flashing={opening} onRevealEnd={finishOpening} />
  </section>
{/if}
