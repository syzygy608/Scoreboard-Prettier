<script lang="ts">
  import { flip } from 'svelte/animate';
  import Icon from './Icon.svelte';
  import { board } from './scoreboardStyles';
  import { ui } from './styles';
  import type { BoardProblem, ProblemResult, Ranking, SortOrder } from './model';

  let { groups, problems, moves = {}, reducedMotion = false, runtimeScoring = false, showOrder = false, sealed = false, spotlight, flashing = false, onRevealEnd }: {
    groups: { order: SortOrder | null; teams: Ranking[] }[];
    problems: BoardProblem[];
    moves?: Record<string, number>;
    reducedMotion?: boolean;
    runtimeScoring?: boolean;
    showOrder?: boolean;
    sealed?: boolean;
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

  const number = new Intl.NumberFormat('zh-TW');
  const legend = $derived([
    { key: 'first', label: '首解' },
    { key: 'passed', label: '通過' },
    { key: 'pending', label: sealed ? '待揭曉' : '評測中' },
    { key: 'failed', label: '未通過' },
  ] as const);

  function resultState(result: ProblemResult | undefined) {
    if (result?.solved) return result.firstToSolve ? 'first' : 'passed';
    if (result?.pending) return 'pending';
    if (result?.judged) return 'failed';
    return 'empty';
  }

  function resultLabel(result: ProblemResult | undefined, kind: string) {
    if (!result || kind === 'empty') return '尚未提交';
    const outcome = legend.find(item => item.key === kind)?.label;
    const details = [outcome, '已評測 ' + result.judged + ' 筆'];
    if (result.pending) details.push((sealed ? '封榜後 ' : '評測中 ') + result.pending + ' 筆');
    if (result.solved && result.time !== null) details.push('通過時間 ' + number.format(result.time));
    if (result.solved && result.runtime !== null) details.push('執行時間 ' + number.format(result.runtime) + ' 秒');
    return details.join('，');
  }
</script>

<div {...board.legend} aria-label="題目狀態圖例">
  {#each legend as item (item.key)}
    <span {...board.legendLabel}><span {...board.result(item.key, true)} data-result={item.key}></span>{item.label}</span>
  {/each}
  <span {...board.legendLabel}><span {...board.result('empty', true)} data-result="empty"></span>未提交</span>
</div>
<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users can scroll the standings.) -->
<div {...board.scroll} bind:this={scrollContainer} role="region" aria-label="計分板，可橫向捲動" tabindex="0">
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
            <span {...board.problemLabel}>{problem.label}</span>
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
              <span {...board.groupCount}>{number.format(group.teams.length)} 隊</span>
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
            <td {...board.cell('solved', raised)}>{number.format(team.solved)}</td>
            <td {...board.cell('penalty', raised)}>
              {#if runtimeScoring && team.runtime != null}{number.format(team.runtime)}
              {:else if team.penalty !== null}{number.format(team.penalty)}
              {:else}—{/if}
            </td>
            {#each problems as problem (problem.id)}
              {@const result = team.problems[problem.id]}
              {@const kind = resultState(result)}
              {@const description = resultLabel(result, kind)}
              {@const highlighted = spotlight?.teamId === team.id && spotlight?.problemId === problem.id}
              {@const revealing = flashing && highlighted}
              <td {...board.cell('problem', raised)} aria-label={description} title={description}
                data-revealing={revealing ? '' : undefined}>
                <span {...board.result(kind, false, highlighted, revealing)} data-result={kind} aria-hidden="true"
                  onanimationend={revealing ? onRevealEnd : undefined}>
                  {#if result?.solved}
                    <strong>{result.judged}</strong>
                    {#if result.time !== null || result.runtime !== null}
                      <small {...board.resultTime}>{number.format(result.time ?? result.runtime ?? 0)}</small>
                    {/if}
                  {:else if result?.pending}
                    <strong>{result.judged ? result.judged + ' + ' : ''}?{result.pending}</strong>
                  {:else if result?.judged}
                    <strong>−{result.judged}</strong>
                  {:else}
                    <span>·</span>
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
