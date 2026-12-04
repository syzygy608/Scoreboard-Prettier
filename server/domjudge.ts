import { sortOrders, type BoardProblem, type ProblemResult, type Snapshot, type SortOrder } from '../src/model';
import type { ResolverStatus } from '../src/resolver';
import { cacheFor } from './cache';
import { newestSubmissionFirst, normalizeSubmissions, readContestTimes } from './contestData';
import {
  contestConfig, createDOMjudgeApi, type Config, type DOMjudgeEnv, type Group,
  type Id, type Judgement, type Named, type Problem, type Run, type Scoreboard, type State, type SubmissionDto, type Team,
} from './domjudgeApi';
import { buildFrozenStandings, type ScoringRules } from './frozenStandings';
import { reconstructResolver } from './resolver';
import { createResolverAccess } from './resolverAccess';

const metadataTtlMs = 30_000;
const snapshotTtlMs = 500;
const recentSubmissionLimit = 40;

type DashboardView = 'live' | 'resolver';
interface DashboardRequest {
  method?: string;
  view?: DashboardView;
  pin?: string;
  clientAddress?: string;
}
export const resolverPinHeader = 'x-resolver-pin';

export const dashboardEndpoints: ReadonlyMap<string, DashboardView> = new Map([
  ['/api/live', 'live'],
  ['/api/resolver', 'resolver'],
]);

interface SourceData {
  snapshot: Snapshot;
  readResolver(): Promise<ResolverStatus>;
}

function byId<T extends { id: Id }>(entries: T[]) {
  return new Map(entries.map(entry => [String(entry.id), entry]));
}

function readBalloonColors(value: string | undefined) {
  const colors = new Map<string, string>();
  if (!value?.trim()) return colors;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return colors;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return colors;

  for (const [id, color] of Object.entries(parsed)) {
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) colors.set(id, color);
  }
  return colors;
}

function apiBalloonColor(rgb: Problem['rgb']) {
  if (typeof rgb !== 'string') return undefined;
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(rgb)) return rgb;

  // DOMjudge also accepts 12-bit RGB channels. Convert those to CSS hex color.
  const channels = /^#([0-9a-f]{3})([0-9a-f]{3})([0-9a-f]{3})$/i.exec(rgb);
  if (channels) return '#' + channels.slice(1).map(channel =>
    Math.round(parseInt(channel, 16) * 255 / 4095).toString(16).padStart(2, '0'),
  ).join('');
}

function createSource(config: Config, balloonColors: ReadonlyMap<string, string>) {
  const { get, readContest } = createDOMjudgeApi(config);
  const getMetadata = cacheFor(metadataTtlMs, readMetadata);
  const getScoringRules = cacheFor(metadataTtlMs, readScoringRules);

  function readScoreboards() {
    return Promise.all(sortOrders.map(async sortOrder => {
      const scoreboard = await get<Scoreboard>('scoreboard', { query: {
        sortorder: String(sortOrder), allteams: 'true',
      } });
      if (!Array.isArray(scoreboard?.rows)) throw new Error('DOMjudge 的排名資料格式不符。');
      return { state: scoreboard.state, rows: scoreboard.rows.map(row => ({ ...row, sortOrder })) };
    }));
  }

  async function readScoringRules(): Promise<ScoringRules | null> {
    const { contest } = await getMetadata();
    function setting(name: string) {
      return get<{ score_in_seconds?: boolean; compile_penalty?: boolean; penalty_time?: number }>(
        'config', { root: true, optional: true, query: { name } },
      );
    }
    const [score, compile, penalty] = await Promise.all([
      setting('score_in_seconds'),
      setting('compile_penalty'),
      typeof contest.penalty_time === 'number' ? Promise.resolve({ penalty_time: contest.penalty_time })
        : setting('penalty_time'),
    ]);
    if (typeof score?.score_in_seconds !== 'boolean' || typeof compile?.compile_penalty !== 'boolean' ||
      typeof penalty?.penalty_time !== 'number') return null;
    return { scoreInSeconds: score.score_in_seconds, compilePenalty: compile.compile_penalty, penaltyMinutes: penalty.penalty_time };
  }

  async function readMetadata() {
    const contest = await readContest();
    const [teams, problems, languages, verdicts, groups] = await Promise.all([
      get<Team[]>('teams'), get<Problem[]>('problems'),
      get<Named[]>('languages'), get<Named[]>('judgement-types', { optional: true }),
      get<Group[]>('groups', { optional: true }),
    ]);
    if (!Array.isArray(teams) || !Array.isArray(problems) || !Array.isArray(languages) || (verdicts !== null && !Array.isArray(verdicts))) {
      throw new Error('DOMjudge 的競賽資料格式不符。');
    }
    return {
      contest, teams: byId(teams), problems: byId(problems), languages: byId(languages),
      verdicts: byId(verdicts ?? []), groups: byId(Array.isArray(groups) ? groups : []),
    };
  }

  async function readCompletedRuns(judgementIds: string[]) {
    const completed = new Map<string, Set<string>>();
    if (!judgementIds.length) return completed;

    const runs = await get<Run[]>('runs', {
      optional: true,
      query: judgementIds.length === 1 ? { judging_id: judgementIds[0] } : undefined,
    });
    if (!Array.isArray(runs)) return completed;

    for (const id of judgementIds) completed.set(id, new Set());
    for (const run of runs) {
      if (run.judgement_type_id) {
        completed.get(String(run.judgement_id))?.add(String(run.ordinal ?? run.id));
      }
    }
    return completed;
  }

  return async (): Promise<SourceData> => {
    const { contest: info, teams, problems, languages, verdicts, groups } = await getMetadata();
    const [state, submissionData, judgements, scoreboards] = await Promise.all([
      get<State>('state'), get<SubmissionDto[]>('submissions'),
      get<Judgement[]>('judgements'), readScoreboards(),
    ]);
    if (!state || !Array.isArray(submissionData) || !Array.isArray(judgements)) {
      throw new Error('DOMjudge 的評測資料格式不符。');
    }

    const { contest, frozenAt, cutoff } = readContestTimes(
      info, state, scoreboards.flatMap(board => board.state ? [board.state] : []),
    );
    const { startedAt, hasStarted, endedAt, frozen } = contest;
    const submissions = normalizeSubmissions(submissionData, judgements, startedAt);

    const teamOrders = new Map<string, SortOrder>();
    const rows = scoreboards.flatMap(board => board.rows).filter(row => {
      const id = String(row.team_id);
      if (teamOrders.has(id)) return false;
      teamOrders.set(id, row.sortOrder);
      return true;
    });
    for (const [id, team] of teams) {
      if (teamOrders.has(id)) continue;
      const orders = (team.group_ids ?? []).map(groupId => groups.get(String(groupId))?.sortorder);
      const sortOrder = sortOrders.find(order => orders.includes(order));
      if (sortOrder !== undefined) teamOrders.set(id, sortOrder);
    }

    // Only the live view receives masked submissions. The resolver still uses the jury data.
    const liveSubmissions = (hasStarted ? submissions : []).flatMap(submission => {
      const sortOrder = teamOrders.get(submission.teamId);
      if (sortOrder === undefined) return [];

      const { submittedAt } = submission;
      const sealed = frozen && (cutoff === null || submittedAt === null || submittedAt >= cutoff);
      const judgement = sealed ? undefined : submission.judgement;
      const pending = !sealed && !judgement?.judgement_type_id;
      return [{ ...submission, judgement, sortOrder, sealed, pending }];
    }).sort(newestSubmissionFirst);
    const pendingSubmissions = liveSubmissions.filter(submission => submission.pending);
    const pendingJudgements = new Set(pendingSubmissions.flatMap(({ judgement }) =>
      judgement ? [String(judgement.id)] : [],
    ));
    const completed = await readCompletedRuns([...pendingJudgements]);

    function teamName(id: Id) {
      const team = teams.get(String(id));
      return team?.display_name || team?.name || '隊伍 ' + id;
    }

    function teamHidden(id: Id) {
      const team = teams.get(String(id));
      return team?.hidden ?? team?.group_ids?.some(groupId => groups.get(String(groupId))?.hidden === true) ?? false;
    }

    const columns = new Map<string, BoardProblem>(
      [...problems.values()].sort((a, b) =>
        (a.ordinal ?? Infinity) - (b.ordinal ?? Infinity) ||
        a.label.localeCompare(b.label, undefined, { numeric: true }),
      ).map(problem => {
        const id = String(problem.id);
        const balloonColor = balloonColors.get(id) ?? apiBalloonColor(problem.rgb);
        return [id, { id, label: problem.label || id, name: problem.name ?? null, balloonColor }];
      }),
    );
    const juryRankings = rows.map(row => {
      const cells = Object.fromEntries((row.problems ?? []).map(cell => {
        const id = String(cell.problem_id);
        if (!columns.has(id)) columns.set(id, { id, label: cell.label || id, name: null });
        return [id, {
          judged: cell.num_judged ?? 0, pending: cell.num_pending ?? 0,
          solved: cell.solved === true, firstToSolve: cell.first_to_solve === true,
          time: cell.time ?? null, runtime: cell.runtime ?? null,
        } satisfies ProblemResult];
      }));
      return {
        id: String(row.team_id), name: teamName(row.team_id),
        rank: row.rank, sortOrder: row.sortOrder, hidden: teamHidden(row.team_id),
        solved: row.score.num_solved, penalty: row.score.total_time ?? null,
        runtime: row.score.total_runtime ?? null, problems: cells,
      };
    }).sort((a, b) => a.sortOrder - b.sortOrder || a.rank - b.rank);

    const boardProblems = [...columns.values()];
    const rankings = hasStarted && frozen ? await readFrozenRankings() : juryRankings;
    const visibleSubmissions = liveSubmissions.filter((submission, index) =>
      index < recentSubmissionLimit || submission.pending,
    );
    const snapshot: Snapshot = {
      contest,
      problems: hasStarted ? boardProblems : [],
      rankings: hasStarted ? rankings ?? [] : juryRankings.map(team => ({ ...team, problems: {} })),
      standingsMessage: rankings === null ? '封榜中，缺少重建排名所需的評測或計分資料。' : undefined,
      submissions: visibleSubmissions.map(submission => {
        const { id, teamId, problemId, languageId, judgement, sortOrder, time, sealed } = submission;
        const problem = problems.get(problemId);
        const verdict = judgement?.judgement_type_id ?? null;
        return {
          id, teamId, sortOrder, time, sealed, verdict,
          team: teamName(teamId), hidden: teamHidden(teamId),
          problem: problem?.label || problemId,
          language: languages.get(languageId)?.name || languageId,
          verdictName: verdict ? verdicts.get(verdict)?.name ?? null : null,
          judgementId: judgement ? String(judgement.id) : null,
          completed: judgement ? completed.get(String(judgement.id))?.size ?? null : null,
          total: sealed ? null : problem?.test_data_count || null,
        };
      }),
      totalSubmissions: liveSubmissions.length,
      pendingSubmissions: pendingSubmissions.length,
    };

    let resolver: Promise<ResolverStatus> | undefined;
    return {
      snapshot,
      readResolver() {
        resolver ??= buildResolver();
        return resolver;
      },
    };

    async function readFrozenRankings() {
      if (startedAt === null) return null;
      const rules = await getScoringRules().catch(() => null);
      if (!rules) return null;

      const attempts = liveSubmissions.toReversed().flatMap(submission => {
        const { valid, teamId, problemId, submittedAt, sealed, judgement } = submission;
        if (!valid || (endedAt !== null && submittedAt !== null && submittedAt >= endedAt)) return [];
        return [{
          teamId, problemId, submittedAt, sealed,
          verdict: judgement?.judgement_type_id ?? null,
          runtime: typeof judgement?.max_run_time === 'number' ? judgement.max_run_time : null,
        }];
      });
      return buildFrozenStandings(juryRankings, attempts, startedAt, rules);
    }

    async function buildResolver(): Promise<ResolverStatus> {
      const { startedAt, endedAt, name } = contest;
      if (startedAt === null || endedAt === null) return { status: 'waiting', message: '比賽尚未結束。' };

      if (frozenAt === null || frozenAt < startedAt || frozenAt >= endedAt) {
        return { status: 'waiting', message: '沒有可用的封榜時間。' };
      }
      if (juryRankings.some(row => Object.values(row.problems).some(result => result.pending > 0))) {
        return { status: 'waiting', message: '尚有提交待評測。' };
      }
      if (juryRankings.length === 0) return { status: 'waiting', message: 'Sort order 0–1 目前沒有可開榜的隊伍。' };
      const rules = await getScoringRules();
      if (!rules) return { status: 'waiting', message: 'DOMjudge 未提供重建封榜所需的罰時設定。' };
      const attempts = submissions.flatMap(submission => {
        if (!submission.valid || submission.submittedAt === null) return [];
        return [{
          teamId: submission.teamId, problemId: submission.problemId,
          submittedAt: submission.submittedAt, verdict: submission.judgement?.judgement_type_id ?? '',
        }];
      });
      return reconstructResolver({
        contestName: name, startedAt, endedAt, frozenAt, problems: boardProblems, final: juryRankings, attempts, ...rules,
      });
    }
  };
}

export function createDashboardHandler(env: DOMjudgeEnv) {
  let readSource: (() => Promise<SourceData>) | undefined;
  const headers = { 'cache-control': 'no-store' };
  const checkResolverAccess = createResolverAccess(env.RESOLVER_PIN);

  return async ({ method = 'GET', view = 'live', pin, clientAddress }: DashboardRequest = {}) => {
    const verifyOnly = view === 'resolver' && method === 'POST';
    if (method !== 'GET' && !verifyOnly) {
      return new Response(null, { status: 405, headers: { ...headers, allow: view === 'resolver' ? 'GET, POST' : 'GET' } });
    }
    if (view === 'resolver') {
      const denial = checkResolverAccess(pin, clientAddress);
      if (denial) {
        const responseHeaders = new Headers(headers);
        if (denial.retryAfter) responseHeaders.set('retry-after', String(denial.retryAfter));
        return Response.json({ error: denial.error }, { status: denial.status, headers: responseHeaders });
      }
      if (verifyOnly) return Response.json({ data: { authorized: true } }, { headers });
    }
    try {
      if (!readSource) {
        const config = contestConfig(env);
        if (!config) return Response.json({ mode: 'demo' }, { headers });
        readSource = cacheFor(snapshotTtlMs, createSource(config, readBalloonColors(env.PROBLEM_BALLOON_COLORS)));
      }
      const source = await readSource();
      const data = view === 'resolver' ? await source.readResolver() : source.snapshot;
      return Response.json({ mode: 'live', data }, { headers });
    } catch (error) {
      return Response.json({
        error: error instanceof Error ? error.message : 'DOMjudge 資料讀取失敗。',
      }, { status: 502, headers });
    }
  };
}
