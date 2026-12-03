import type { Ranking } from './model';

export function rankTogether(teams: Ranking[], runtimeScoring: boolean): Ranking[] {
  const scores = teams.map(team => {
    const secondary = runtimeScoring ? team.runtime : team.penalty;
    const lastSolve = Math.max(0, ...Object.values(team.problems).map(result =>
      result.solved ? result.time ?? 0 : 0,
    ));
    return { team, secondary: secondary ?? Infinity, lastSolve };
  });

  function compare(a: (typeof scores)[number], b: (typeof scores)[number]) {
    if (a.team.solved !== b.team.solved) return b.team.solved - a.team.solved;
    if (a.secondary !== b.secondary) return a.secondary - b.secondary;
    return a.lastSolve - b.lastSolve;
  }

  scores.sort(compare);
  let rank = 0;
  return scores.map((score, index) => {
    if (index === 0 || compare(score, scores[index - 1]) !== 0) rank = index + 1;
    return { ...score.team, rank };
  });
}
