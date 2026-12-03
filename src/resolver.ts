import type { BoardProblem, ProblemResult, Ranking, SortOrder } from './model';
import { rankTogether } from './ranking';

export interface Reveal {
  teamId: string;
  problemId: string;
  result: ProblemResult;
  solvedDelta: number;
  penaltyDelta: number;
}

export interface ResolverData {
  contestName: string;
  frozenAt: number;
  problems: BoardProblem[];
  initial: Ranking[];
  final: Ranking[];
  reveals: Reveal[];
}

export type ResolverStatus =
  | { status: 'waiting'; message: string }
  | { status: 'ready'; data: ResolverData };

export interface ResolverFrame {
  rankings: Ranking[];
  revealed: Reveal[];
}

export function startResolver(data: ResolverData, sortOrder: SortOrder): ResolverFrame {
  return { rankings: data.initial.filter(team => team.sortOrder === sortOrder), revealed: [] };
}

export function nextReveal(data: ResolverData, frame: ResolverFrame) {
  const key = (item: Reveal) => JSON.stringify([item.teamId, item.problemId]);
  const revealed = new Set(frame.revealed.map(key));
  const pending = new Map<string, Reveal>();
  for (const item of data.reveals) {
    if (!pending.has(item.teamId) && !revealed.has(key(item))) pending.set(item.teamId, item);
  }
  for (let i = frame.rankings.length - 1; i >= 0; i--) {
    const item = pending.get(frame.rankings[i].id);
    if (item) return item;
  }
  return null;
}

export function advanceResolver(data: ResolverData, frame: ResolverFrame): ResolverFrame {
  const reveal = nextReveal(data, frame);
  if (!reveal) return frame;
  const ranked = rankTogether(frame.rankings.map(team => {
    if (team.id !== reveal.teamId) return team;
    return {
      ...team,
      solved: team.solved + reveal.solvedDelta,
      penalty: team.penalty === null ? null : team.penalty + reveal.penaltyDelta,
      problems: { ...team.problems, [reveal.problemId]: reveal.result },
    };
  }), false);

  const next = { rankings: ranked, revealed: [...frame.revealed, reveal] };
  if (nextReveal(data, next)) return next;
  const ids = new Set(ranked.map(team => team.id));
  return { ...next, rankings: data.final.filter(team => ids.has(team.id)) };
}
