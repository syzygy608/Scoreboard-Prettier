<script lang="ts">
  import { flip } from 'svelte/animate';
  import Icon from './Icon.svelte';
  import { board } from './scoreboardStyles';
  import { ui } from './styles';
  import { emptyProblemResult, formatNumber, type BoardProblem, type ProblemResult, type Ranking, type SortOrder } from './model';

  let { groups, problems, moves = {}, reducedMotion = false, runtimeScoring = false, showOrder = false, mode = 'live', spotlight, flashing = false, onRevealEnd }: {
    groups: { order: SortOrder | null; teams: Ranking[] }[];
    problems: BoardProblem[];
    moves?: Record<string, number>;
    reducedMotion?: boolean;
    runtimeScoring?: boolean;
    showOrder?: boolean;
    mode?: 'live' | 'frozen' | 'resolving';
    spotlight?: { teamId: string; problemId: string } | null;
    flashing?: boolean;
    onRevealEnd?: () => void;
  } = $props();
  let scrollContainer = $state<HTMLDivElement>();

  $effect(() => {
    if (!flashing || !spotlight || !scrollContainer) return;
    const cell = scrollContainer.querySelector('[data-revealing]');
    if (!cell) return;

    const bounds = scrollContainer.getBoundingClientRect();
    const target = cell.getBoundingClientRect();
    const header = scrollContainer.querySelector('thead')?.getBoundingClientRect();
    const team = scrollContainer.querySelector('thead th:nth-child(2)')?.getBoundingClientRect();
    const top = Math.max(bounds.top, header?.bottom ?? bounds.top) + 4;
    const left = Math.max(bounds.left, team?.right ?? bounds.left) + 4;
    const bottom = bounds.top + scrollContainer.clientHeight - 4;
    const right = bounds.left + scrollContainer.clientWidth - 4;
    scrollContainer.scrollBy({
      top: target.top < top ? target.top - top : Math.max(0, target.bottom - bottom),
      left: target.left < left ? target.left - left : Math.max(0, target.right - right),
      behavior: 'instant',
    });
  });

  const legend = {
    first: '首解', passed: '通過', pending: '評測中', sealed: '待揭曉', failed: '未通過', empty: '未提交',
  } as const;
  type ResultKind = keyof typeof legend;
  const legendItems = Object.keys(legend) as ResultKind[];
  const visibleLegend = $derived(legendItems.filter(kind =>
    (kind !== 'sealed' || mode !== 'live') && (kind !== 'pending' || mode !== 'resolving'),
  ));

  function resultKind(result: ProblemResult, waiting: number): ResultKind {
    if (result.solved) return result.firstToSolve ? 'first' : 'passed';
    if (waiting) return 'sealed';
    if (result.pending) return 'pending';
    if (result.judged) return 'failed';
    return 'empty';
  }

  function describeResult(result = emptyProblemResult) {
    const waiting = mode === 'resolving' ? result.pending : result.sealed ?? 0;
    const pending = mode === 'resolving' ? 0 : result.pending;
    const kind = resultKind(result, waiting);
    if (kind === 'empty') return { kind, label: '尚未提交', value: '·' };

    const details: string[] = [legend[kind], '已評測 ' + result.judged + ' 筆'];
    if (pending) details.push('評測中 ' + pending + ' 筆');
    if (waiting) details.push('封榜後 ' + waiting + ' 筆');
    if (result.solved && result.time !== null) details.push('通過時間 ' + formatNumber(result.time));
    if (result.solved && result.runtime !== null) details.push('執行時間 ' + formatNumber(result.runtime) + ' 秒');

    const label = details.join('，');
    if (result.solved) {
      const time = runtimeScoring ? result.runtime ?? result.time : result.time ?? result.runtime;
      return { kind, label, value: result.judged, detail: time === null ? undefined : formatNumber(time) };
    }
    if (waiting || pending) {
      const judged = result.judged ? result.judged + ' + ' : '';
      const value = judged + '?' + (waiting || pending);
      return { kind, label, value, detail: waiting && pending ? '評測 ' + pending : undefined };
    }
    return { kind, label, value: '−' + result.judged };
  }
</script>

{#if problems.length}
  <div {...board.legend} aria-label="題目狀態圖例">
    {#each visibleLegend as kind (kind)}
      <span {...board.legendLabel}><span {...board.result(kind, true)} data-result={kind}></span>{legend[kind]}</span>
    {/each}
  </div>
{/if}
<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users can scroll the standings.) -->
<div {...board.scroll} bind:this={scrollContainer} role="region" aria-label="計分板，可橫向捲動" data-standings-scroll tabindex="0">
  <table {...board.table(problems.length)}>
    <colgroup>
      <col {...board.rankColumn} /><col /><col {...board.solvedColumn} /><col {...board.penaltyColumn} />
      {#each problems as problem (problem.id)}<col {...board.problemColumn} />{/each}
    </colgroup>
    <thead {...board.head}>
      <tr>
        <th scope="col" {...board.heading('rank')}>名次</th>
        <th scope="col" {...board.heading('team')}>隊伍</th>
        <th scope="col" {...board.heading('score')}>解題</th>
        <th scope="col" {...board.heading('score')}>{runtimeScoring ? '執行秒數' : '罰時'}</th>
        {#each problems as problem (problem.id)}
          <th scope="col" {...board.heading('problem')} title={problem.name ?? undefined}
            aria-label={problem.name ? '題目 ' + problem.label + ' ' + problem.name : '題目 ' + problem.label}>
            <span {...board.problemLabel}>
              {#if problem.balloonColor}
                <span {...board.balloonDot(problem.balloonColor)} aria-hidden="true"></span>
              {/if}
              <span>{problem.label}</span>
            </span>
          </th>
        {/each}
      </tr>
    </thead>
    {#each groups as group (group.order)}
      <tbody {...ui.order(group.order ?? 0)} data-order={group.order}>
        {#if group.order !== null}
          <tr>
            <th {...board.groupHeader} scope="rowgroup" colspan={4 + problems.length}>
              <span {...ui.chip(group.order)} data-order={group.order}>Sort order {group.order}</span>
              <span {...board.groupCount}>{formatNumber(group.teams.length)} 隊</span>
            </th>
          </tr>
        {/if}
        {#each group.teams as team (team.id)}
          {@const raised = moves[team.id] > 0}
          <tr animate:flip={{ duration: reducedMotion ? 0 : 500 }}>
            <td {...board.cell('rank', raised)}><span {...ui.rankNumber(team.rank === 1)}>{team.rank}</span></td>
            <th scope="row" {...board.cell('team', raised)}>
              <span {...ui.teamName}>{team.name}</span>
              {#if showOrder}
                <span {...ui.chip(team.sortOrder, true)} data-order={team.sortOrder}>Order {team.sortOrder}</span>
              {/if}
              {#if team.hidden}<span {...ui.hidden(true)}>未公開</span>{/if}
              {#if moves[team.id]}
                <span {...ui.change(moves[team.id] < 0)}
                  aria-label={(moves[team.id] > 0 ? '上升 ' : '下降 ') + Math.abs(moves[team.id]) + ' 名'}>
                  <Icon name={moves[team.id] > 0 ? 'up' : 'down'} size={13} />{Math.abs(moves[team.id])}
                </span>
              {/if}
            </th>
            <td {...board.cell('solved', raised)}>{formatNumber(team.solved)}</td>
            <td {...board.cell('penalty', raised)}>
              {#if runtimeScoring && team.runtime != null}{formatNumber(team.runtime)}
              {:else if team.penalty !== null}{formatNumber(team.penalty)}
              {:else}—{/if}
            </td>
            {#each problems as problem (problem.id)}
              {@const result = describeResult(team.problems[problem.id])}
              {@const highlighted = spotlight?.teamId === team.id && spotlight?.problemId === problem.id}
              {@const revealing = flashing && highlighted}
              {@const frozenWaiting = mode === 'frozen' && (result.kind === 'sealed' || result.kind === 'pending')}
              <td {...board.cell('problem', raised)} aria-label={result.label} title={result.label}
                data-revealing={revealing ? '' : undefined}>
                <span {...board.result(result.kind, false, highlighted, revealing, frozenWaiting)} data-result={result.kind} aria-hidden="true"
                  onanimationend={revealing ? onRevealEnd : undefined}>
                  {#if result.kind === 'empty'}
                    <span>{result.value}</span>
                  {:else}
                    <strong>{result.value}</strong>
                    {#if result.detail}<small {...board.resultTime}>{result.detail}</small>{/if}
                  {/if}
                </span>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    {/each}
  </table>
</div>
