<script lang="ts">
  import Icon from './Icon.svelte';
  import ContestClock from './ContestClock.svelte';
  import Sigil from './Sigil.svelte';
  import StandingsTable from './StandingsTable.svelte';
  import { board } from './scoreboardStyles';
  import { ui } from './styles';
  import { sortOrders, type Snapshot } from './model';
  import { rankTogether } from './ranking';

  let { snapshot, elapsed, remaining, error, moves, reducedMotion }: {
    snapshot: Snapshot | null;
    elapsed: number | null;
    remaining: number | null;
    error: string;
    moves: Record<string, number>;
    reducedMotion: boolean;
  } = $props();

  let query = $state('');
  let view = $state<'mixed' | 'separate'>('separate');
  const keywords = $derived(query.trim().toLocaleLowerCase());
  const teams = $derived(snapshot?.rankings ?? []);
  const problems = $derived(snapshot?.problems ?? []);
  const runtimeScoring = $derived(teams.some(team => team.runtime != null) && teams.every(team => team.penalty === null));
  const ranked = $derived(view === 'mixed' ? rankTogether(teams, runtimeScoring) : teams);
  const matches = $derived(ranked.filter(team => team.name.toLocaleLowerCase().includes(keywords)));
  const groups = $derived((view === 'mixed' ? [{ order: null, teams: matches }] : sortOrders.map(order => ({
    order, teams: matches.filter(team => team.sortOrder === order),
  }))).filter(group => group.teams.length > 0));
  const number = new Intl.NumberFormat('zh-TW');
</script>

<section {...ui.hero} aria-labelledby="board-title">
  <Sigil />
  <div {...ui.heroContent}>
    <div {...ui.eyebrow}><Icon name="trophy" size={14} /> STANDINGS</div>
    <h1 id="board-title" {...ui.heroHeading}>計分板</h1>
    <p {...ui.heroName}>{snapshot?.contest.name ?? 'DOMjudge 競賽'}</p>
  </div>
  <ContestClock contest={snapshot?.contest} {elapsed} {remaining} />
</section>

{#if error}
  <div {...ui.error} role="status"><Icon name="alert" />{error} {snapshot ? '目前顯示上次同步的資料。' : '稍後會自動重試。'}</div>
{/if}

<section {...board.panel} aria-labelledby="standing-title">
  <div {...board.toolbar}>
    <div>
      <h2 {...ui.sectionTitle} id="standing-title">隊伍排名</h2>
      {#if snapshot}
        <p {...board.toolbarText}>{number.format(teams.length)} 支隊伍<span aria-hidden="true"> · </span>{number.format(problems.length)} 題</p>
      {/if}
    </div>
    <div {...board.controls}>
      <div {...board.views} role="group" aria-label="排名顯示模式">
        <button {...board.choice(view === 'mixed')} type="button" aria-pressed={view === 'mixed'} onclick={() => { view = 'mixed'; }}>混合</button>
        <button {...board.choice(view === 'separate')} type="button" aria-pressed={view === 'separate'} onclick={() => { view = 'separate'; }}>分開</button>
      </div>
      <label {...board.search}>
        <Icon name="search" size={17} />
        <input {...board.input} type="search" placeholder="搜尋隊伍" aria-label="搜尋隊伍" bind:value={query} />
      </label>
    </div>
  </div>
  {#if groups.length}
    <StandingsTable {groups} {problems} {reducedMotion} {runtimeScoring}
      moves={view === 'separate' ? moves : {}} showOrder={view === 'mixed'} />
  {:else}
    <div {...ui.empty}><Icon name="trophy" size={24} />
      <p {...ui.emptyText}>{teams.length ? '找不到符合搜尋條件的隊伍' : snapshot ? 'Sort order 0–1 目前沒有隊伍排名' : error ? '等待 DOMjudge 資料' : '正在同步排名'}</p>
    </div>
  {/if}
</section>

