import { emptyProblemResult, sortOrders, type ProblemResult, type Ranking } from '../src/model';
import { rankTogether } from '../src/ranking';

export interface ScoringRules {
  scoreInSeconds: boolean;
  compilePenalty: boolean;
  penaltyMinutes: number;
}

interface FrozenAttempt {
  teamId: string;
  problemId: string;
  submittedAt: number | null;
  sealed: boolean;
  verdict: string | null;
  runtime: number | null;
}

export function buildFrozenStandings(
  jury: Ranking[], attempts: FrozenAttempt[], startedAt: number, rules: ScoringRules,
): Ranking[] | null {
  const runtimeScoring = jury.some(team => team.runtime != null) && jury.every(team => team.penalty === null);
  const standardScoring = jury.every(team =>
    (runtimeScoring ? team.runtime != null : team.penalty !== null) &&
    team.solved === Object.values(team.problems).filter(result => result.solved).length,
  );
  if (!standardScoring) return null;

  const rankedTeams = jury.map(team => ({
    ...team,
    rank: 0,
    solved: 0,
    penalty: runtimeScoring ? null : 0,
    runtime: runtimeScoring ? 0 : null,
    problems: Object.create(null) as Record<string, ProblemResult>,
  })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const teamsById = new Map(rankedTeams.map(team => [team.id, team]));
  const firstSolves = new Set<string>();
  const unitSeconds = rules.scoreInSeconds ? 1 : 60;
  const wrongPenalty = rules.penaltyMinutes * 60 / unitSeconds;

  // Attempts are supplied in submission order. Jury scores and ranks never enter the frozen view.
  for (const attempt of attempts) {
    const team = teamsById.get(attempt.teamId);
    if (!team || (attempt.submittedAt !== null && attempt.submittedAt < startedAt)) continue;
    const result = team.problems[attempt.problemId] ??= { ...emptyProblemResult };

    if (attempt.sealed || attempt.submittedAt === null) {
      if (!result.solved) result.sealed = (result.sealed ?? 0) + 1;
      continue;
    }
    if (result.solved) {
      if (runtimeScoring && attempt.verdict === 'AC') {
        if (result.runtime === null || attempt.runtime === null) return null;
        const fastest = Math.min(result.runtime, attempt.runtime);
        team.runtime = (team.runtime ?? 0) + fastest - result.runtime;
        result.runtime = fastest;
      }
      continue;
    }
    if (!attempt.verdict) {
      result.pending++;
      continue;
    }
    if (attempt.verdict === 'CE' && !rules.compilePenalty) continue;

    result.judged++;
    if (attempt.verdict !== 'AC') continue;
    if (runtimeScoring && attempt.runtime === null) return null;

    result.solved = true;
    result.firstToSolve = !firstSolves.has(attempt.problemId);
    result.time = Math.floor((attempt.submittedAt - startedAt) / (1000 * unitSeconds));
    result.runtime = runtimeScoring ? attempt.runtime : null;
    firstSolves.add(attempt.problemId);
    team.solved++;
    if (team.penalty !== null) team.penalty += result.time + (result.judged - 1) * wrongPenalty;
    if (team.runtime !== null && result.runtime !== null) team.runtime += result.runtime;
  }

  return sortOrders.flatMap(order => rankTogether(rankedTeams.filter(team => team.sortOrder === order), runtimeScoring));
}
