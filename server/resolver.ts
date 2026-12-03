import { sortOrders, type BoardProblem, type ProblemResult, type Ranking } from '../src/model';
import { rankTogether } from '../src/ranking';
import type { ResolverStatus, Reveal } from '../src/resolver';

interface Attempt {
  teamId: string;
  problemId: string;
  submittedAt: number;
  verdict: string;
}

interface ResolverInput {
  contestName: string;
  startedAt: number;
  endedAt: number;
  frozenAt: number;
  problems: BoardProblem[];
  final: Ranking[];
  attempts: Attempt[];
  penaltyMinutes: number;
  scoreInSeconds: boolean;
  compilePenalty: boolean;
}

export function reconstructResolver(input: ResolverInput): ResolverStatus {
  const { contestName, startedAt, endedAt, frozenAt, problems, final } = input;
  const deltaUnit = input.scoreInSeconds ? 1 : 60;
  const scoresAt = (ms: number) => Math.floor((ms - startedAt) / (1000 * deltaUnit));
  const wrongPenalty = input.penaltyMinutes * 60 / deltaUnit;
  if (final.some(row => row.penalty === null ||
    Object.values(row.problems).filter(cell => cell.solved).length !== row.solved)) {
    return { status: 'waiting', message: '目前的開榜支援以罰時排名、每題一分的 ICPC 賽制。' };
  }

  const attemptsByTeam = new Map<string, Map<string, Attempt[]>>();
  for (const attempt of input.attempts) {
    if (attempt.submittedAt < startedAt || attempt.submittedAt >= endedAt) continue;
    const byProblem = attemptsByTeam.get(attempt.teamId) ?? new Map<string, Attempt[]>();
    const attempts = byProblem.get(attempt.problemId) ?? [];
    attempts.push(attempt);
    byProblem.set(attempt.problemId, attempts);
    attemptsByTeam.set(attempt.teamId, byProblem);
  }

  const reveals: Reveal[] = [];
  const initialRows = final.map(team => {
    let solved = team.solved;
    let penalty = team.penalty ?? 0;
    const cells = { ...team.problems };
    const attempts = attemptsByTeam.get(team.id);
    for (const problem of problems) {
      const result = cells[problem.id];
      const history = (attempts?.get(problem.id) ?? []).toSorted((a, b) => a.submittedAt - b.submittedAt);
      const afterFreeze = history.filter(attempt => attempt.submittedAt >= frozenAt);
      if (!result || !afterFreeze.length) continue;

      const firstAccepted = history.find(attempt => attempt.verdict === 'AC');
      const solvedAfterFreeze = result.solved && (firstAccepted
        ? firstAccepted.submittedAt >= frozenAt
        : result.time !== null && result.time >= Math.ceil((frozenAt - startedAt) / (1000 * deltaUnit)));
      if (result.solved && !solvedAfterFreeze) continue;

      const judged = history.filter(attempt =>
        attempt.submittedAt < frozenAt && attempt.verdict && (input.compilePenalty || attempt.verdict !== 'CE'),
      ).length;
      const sealed: ProblemResult = {
        judged, pending: afterFreeze.length, solved: false, firstToSolve: false, time: null, runtime: null,
      };
      const solvedDelta = Number(solvedAfterFreeze);
      const penaltyDelta = solvedAfterFreeze
        ? (result.time ?? scoresAt(firstAccepted?.submittedAt ?? frozenAt)) + Math.max(0, result.judged - 1) * wrongPenalty
        : 0;
      solved -= solvedDelta;
      penalty -= penaltyDelta;
      cells[problem.id] = sealed;
      reveals.push({ teamId: team.id, problemId: problem.id, result, solvedDelta, penaltyDelta });
    }
    return { ...team, solved, penalty, problems: cells };
  });

  const changedTeams = new Set(reveals.map(reveal => reveal.teamId));
  const initial = sortOrders.flatMap(order => {
    const group = initialRows.filter(team => team.sortOrder === order);
    return group.some(team => changedTeams.has(team.id)) ? rankTogether(group, false) : group;
  });
  return { status: 'ready', data: { contestName, frozenAt, problems, initial, final, reveals } };
}
