<script lang="ts">
  import Icon from './Icon.svelte';
  import StandingsTable from './StandingsTable.svelte';
  import { board } from './scoreboardStyles';
  import { ui } from './styles';
  import { formatNumber, sortOrders, type Snapshot } from './model';
  import { rankTogether } from './ranking';

  let { snapshot, error, moves, reducedMotion, toggleDemoFreeze }: {
    snapshot: Snapshot | null;
    error: string;
    moves: Record<string, number>;
    reducedMotion: boolean;
    toggleDemoFreeze?: () => void;
  } = $props();

  let query = $state('');
  let view = $state<'mixed' | 'separate'>('separate');
  const keywords = $derived(query.trim().toLocaleLowerCase());
  const teams = $derived(snapshot?.rankings ?? []);
  const problems = $derived(snapshot?.problems ?? []);
  const runtimeScoring = $derived(teams.some(team => team.runtime != null) && teams.every(team => team.penalty === null));
  const ranked = $derived(view === 'mixed' ? rankTogether(teams, runtimeScoring) : teams);
  const matches = $derived(ranked.filter(team => team.name.toLocaleLowerCase().includes(keywords)));
  const groups = $derived.by(() => {
    if (!matches.length) return [];
    if (view === 'mixed') return [{ order: null, teams: matches }];

    return sortOrders.map(order => ({
      order,
      teams: matches.filter(team => team.sortOrder === order),
    })).filter(group => group.teams.length > 0);
  });
  const emptyMessage = $derived.by(() => {
    if (snapshot?.standingsMessage) return snapshot.standingsMessage;
    if (teams.length) return '找不到符合搜尋條件的隊伍';
    if (snapshot) return 'Sort order 0–1 目前沒有隊伍排名';
    return error ? '等待 DOMjudge 資料' : '正在同步排名';
  });
</script>

<section {...ui.panel} aria-labelledby="standing-title">
  <div {...board.toolbar}>
    <div>
      <h2 {...ui.sectionTitle} id="standing-title">隊伍排名</h2>
      {#if snapshot}
        <p {...board.toolbarText}>
          {formatNumber(teams.length)} 支隊伍{#if problems.length}<span aria-hidden="true"> · </span>{formatNumber(problems.length)} 題{/if}
        </p>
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
      {#if toggleDemoFreeze}
        <button {...ui.button} type="button" onclick={toggleDemoFreeze}>
          <Icon name={snapshot?.contest.frozen ? 'unlock' : 'lock'} size={16} />
          {snapshot?.contest.frozen ? '解除封榜' : '模擬封榜'}
        </button>
      {/if}
    </div>
  </div>
  {#if groups.length}
    <StandingsTable {groups} {problems} {reducedMotion} {runtimeScoring}
      moves={view === 'separate' ? moves : {}} showOrder={view === 'mixed'} mode={snapshot?.contest.frozen ? 'frozen' : 'live'} />
  {:else}
    <div {...ui.empty}><Icon name="trophy" size={24} />
      <p {...ui.emptyText}>{emptyMessage}</p>
    </div>
  {/if}
</section>

