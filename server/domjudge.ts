import { sortOrders, type BoardProblem, type ProblemResult, type Snapshot, type SortOrder } from '../src/model';
import type { ResolverStatus } from '../src/resolver';
import { reconstructResolver } from './resolver';

type Env = Record<string, string | undefined>;
type Id = string | number;
interface SubmissionDto { id: Id; team_id: Id; problem_id: Id; language_id: Id; time: string; contest_time: string; valid?: boolean }
interface Judgement { id: Id; submission_id: Id; judgement_type_id?: string | null; start_time?: string; current?: boolean; valid?: boolean }
interface Run { id: Id; judgement_id: Id; ordinal?: number; judgement_type_id?: string | null }
interface Team { id: Id; name: string; display_name?: string; group_ids?: Id[]; hidden?: boolean }
interface Problem { id: Id; label: string; name?: string; ordinal?: number; test_data_count?: number }
interface Named { id: Id; name: string }
interface Group { id: Id; sortorder?: number; hidden?: boolean }
interface ContestDto {
  id: Id; name: string; formal_name?: string; start_time?: string; duration?: string;
  scoreboard_freeze_duration?: string; penalty_time?: number;
}
interface State { started?: string; ended?: string; frozen?: string; thawed?: string }
interface ScoreboardProblem {
  problem_id: Id;
  label?: string;
  num_judged: number;
  num_pending: number;
  solved: boolean;
  first_to_solve?: boolean;
  time?: number | null;
  runtime?: number | null;
}
interface Scoreboard {
  rows: {
    team_id: Id;
    rank: number;
    score: { num_solved: number; total_time?: number | null; total_runtime?: number | null };
    problems?: ScoreboardProblem[];
  }[];
}

function byId<T extends { id: Id }>(entries: T[]) {
  return new Map(entries.map(entry => [String(entry.id), entry]));
}

function timestamp(value?: string) {
  const result = value ? Date.parse(value) : NaN;
  return Number.isFinite(result) ? result : null;
}

function seconds(value?: string) {
  if (!value || !/^\d+:\d\d:\d\d(?:\.\d+)?$/.test(value)) return null;
  const [h, m, s] = value.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

function contestConfig(env: Env) {
  const values = [env.DOMJUDGE_API_URL?.trim(), env.DOMJUDGE_USERNAME?.trim(), env.DOMJUDGE_PASSWORD, env.DOMJUDGE_CONTEST_ID?.trim()];
  if (values.every(value => !value)) return null;
  const [root, user, password, id] = values;
  if (!root || !user || !password || !id) throw new Error('請在 .env 填寫 API URL、管理員帳號密碼與 Contest ID。');
  let base: URL;
  try {
    base = new URL(root);
  } catch {
    throw new Error('DOMJUDGE_API_URL 格式錯誤。');
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || id === '.' || id === '..') {
    throw new Error('請確認 DOMjudge API URL 與 Contest ID 格式。');
  }
  const path = base.pathname.replace(/\/+$/, '');
  if (path === '') {
    base.pathname = '/api/v4/';
  } else if (/\/api(?:\/doc(?:\.json)?)?$/.test(path)) {
    base.pathname = path.replace(/\/doc(?:\.json)?$/, '') + '/v4/';
  } else {
    base.pathname = path + '/';
  }
  return { base, user, password, id };
}

type Config = NonNullable<ReturnType<typeof contestConfig>>;
interface SourceData {
  snapshot: Snapshot;
  readResolver(): Promise<ResolverStatus>;
}

function createSource({ base, user, password, id }: Config) {
  const prefix = 'contests/' + encodeURIComponent(id);
  const auth = 'Basic ' + Buffer.from(user + ':' + password).toString('base64');

  class ApiError extends Error {
    constructor(readonly status: number, resource: string) {
      super('DOMjudge ' + resource + ' 回傳 HTTP ' + status + '。');
    }
  }

  async function get<T>(path: string, options: { optional?: boolean; query?: Record<string, string>; root?: boolean } = {}): Promise<T | null> {
    const url = new URL(options.root ? path : path ? prefix + '/' + path : prefix, base);
    for (const [name, value] of Object.entries(options.query ?? {})) {
      url.searchParams.set(name, value);
    }
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { accept: 'application/json', authorization: auth },
        signal: AbortSignal.timeout(12000),
        redirect: 'error',
      });
    } catch {
      throw new Error('無法連線到 DOMjudge。請確認 API URL 與網路。');
    }
    if (options.optional && [401, 403, 404].includes(response.status)) return null;
    if (!response.ok) {
      throw new ApiError(response.status, path || 'contest');
    }
    try {
      return await response.json() as T;
    } catch {
      throw new Error('DOMjudge 回傳非 JSON 資料。請確認 API URL。');
    }
  }

  async function readContest() {
    try {
      const contest = await get<ContestDto>('');
      if (!contest || typeof contest.name !== 'string') {
        throw new Error('DOMjudge 的競賽資料格式不符。');
      }
      return contest;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw new Error('DOMjudge 找不到這場競賽（HTTP 404）。請核對 .env 的 DOMJUDGE_CONTEST_ID 與 API URL。');
      }
      throw error;
    }
  }

  let metadata: { until: number; promise: ReturnType<typeof readMetadata> } | undefined;
  async function readScoreboard(sortOrder: SortOrder) {
    const scoreboard = await get<Scoreboard>('scoreboard', { query: { sortorder: String(sortOrder), allteams: 'true' } });
    if (!Array.isArray(scoreboard?.rows)) throw new Error('DOMjudge 的排名資料格式不符。');
    return scoreboard.rows.map(row => ({ ...row, sortOrder }));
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

  return async (): Promise<SourceData> => {
    if (!metadata || metadata.until <= Date.now()) {
      metadata = {
        until: Date.now() + 30000,
        promise: readMetadata().catch(error => {
          metadata = undefined;
          throw error;
        }),
      };
    }
    const { contest, teams, problems, languages, verdicts, groups } = await metadata.promise;
    const [state, allSubmissions, judgements, scoreboards] = await Promise.all([
      get<State>('state'), get<SubmissionDto[]>('submissions'),
      get<Judgement[]>('judgements'), Promise.all(sortOrders.map(readScoreboard)),
    ]);
    if (!state || !Array.isArray(allSubmissions) || !Array.isArray(judgements)) {
      throw new Error('DOMjudge 的評測資料格式不符。');
    }

    const rankOrders = new Map<string, SortOrder>();
    const rows = scoreboards.flat().filter(row => {
      const id = String(row.team_id);
      if (rankOrders.has(id)) return false;
      rankOrders.set(id, row.sortOrder);
      return true;
    });
    const teamOrders = new Map(rankOrders);
    for (const [id, team] of teams) {
      if (teamOrders.has(id)) continue;
      const orders = (team.group_ids ?? []).map(groupId => groups.get(String(groupId))?.sortorder);
      const sortOrder = sortOrders.find(order => orders.includes(order));
      if (sortOrder !== undefined) teamOrders.set(id, sortOrder);
    }
    const submissions = allSubmissions.flatMap(submission => {
      const sortOrder = teamOrders.get(String(submission.team_id));
      return sortOrder === undefined ? [] : [{ ...submission, sortOrder }];
    });

    const latest = new Map<string, Judgement>();
    for (const judgement of judgements) {
      if (judgement.current === false || judgement.valid === false) continue;
      const key = String(judgement.submission_id);
      const previous = latest.get(key);
      if (!previous ||
        (timestamp(judgement.start_time) ?? 0) > (timestamp(previous.start_time) ?? 0) ||
        ((timestamp(judgement.start_time) ?? 0) === (timestamp(previous.start_time) ?? 0) &&
          String(judgement.id).localeCompare(String(previous.id), undefined, { numeric: true }) > 0)
      ) latest.set(key, judgement);
    }

    const pendingJudgements = new Set<string>();
    for (const submission of submissions) {
      const judgement = latest.get(String(submission.id));
      if (judgement && !judgement.judgement_type_id) pendingJudgements.add(String(judgement.id));
    }
    const runs = pendingJudgements.size > 0
      ? await get<Run[]>('runs', {
          optional: true,
          query: pendingJudgements.size === 1 ? { judging_id: [...pendingJudgements][0] } : undefined,
        })
      : null;
    const completed = new Map<string, Set<string>>();
    if (Array.isArray(runs)) {
      for (const id of pendingJudgements) completed.set(id, new Set());
      for (const run of runs) {
        if (run.judgement_type_id) {
          completed.get(String(run.judgement_id))?.add(String(run.ordinal ?? run.id));
        }
      }
    }

    function teamName(id: Id) {
      const team = teams.get(String(id));
      return team?.display_name || team?.name || '隊伍 ' + id;
    }

    function teamHidden(id: Id) {
      const team = teams.get(String(id));
      return team?.hidden ?? team?.group_ids?.some(groupId => groups.get(String(groupId))?.hidden === true) ?? false;
    }

    const ordered = submissions.toSorted((a, b) =>
      (timestamp(b.time) ?? 0) - (timestamp(a.time) ?? 0) ||
      (seconds(b.contest_time) ?? 0) - (seconds(a.contest_time) ?? 0) ||
      String(b.id).localeCompare(String(a.id), undefined, { numeric: true }),
    );
    const visible = ordered.slice(0, 40);
    for (const submission of ordered.slice(40)) {
      if (!latest.get(String(submission.id))?.judgement_type_id) visible.push(submission);
    }
    const columns = new Map<string, BoardProblem>(
      [...problems.values()].sort((a, b) =>
        (a.ordinal ?? Infinity) - (b.ordinal ?? Infinity) ||
        a.label.localeCompare(b.label, undefined, { numeric: true }),
      ).map(problem => [
        String(problem.id),
        { id: String(problem.id), label: problem.label || String(problem.id), name: problem.name ?? null },
      ]),
    );
    const rankings = rows.map(row => {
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
    const snapshot: Snapshot = {
      contest: {
        name: contest.formal_name || contest.name,
        startedAt: timestamp(state.started) ?? timestamp(contest.start_time),
        duration: seconds(contest.duration),
        endedAt: timestamp(state.ended),
        frozen: Boolean(state.frozen && !state.thawed),
      },
      problems: [...columns.values()],
      rankings,
      submissions: visible.map(submission => {
        const problem = problems.get(String(submission.problem_id));
        const judgement = latest.get(String(submission.id));
        const verdict = judgement?.judgement_type_id ?? null;
        return {
          id: String(submission.id), teamId: String(submission.team_id), team: teamName(submission.team_id),
          sortOrder: submission.sortOrder, hidden: teamHidden(submission.team_id),
          problem: problem?.label || String(submission.problem_id),
          language: languages.get(String(submission.language_id))?.name || String(submission.language_id),
          time: submission.contest_time?.split('.')[0] ?? '',
          verdict, verdictName: verdict ? verdicts.get(verdict)?.name ?? null : null,
          judgementId: judgement ? String(judgement.id) : null,
          completed: judgement ? completed.get(String(judgement.id))?.size ?? null : null,
          total: problem?.test_data_count || null,
        };
      }),
      totalSubmissions: submissions.length,
      pendingSubmissions: submissions.filter(submission => !latest.get(String(submission.id))?.judgement_type_id).length,
    };

    let resolver: Promise<ResolverStatus> | undefined;
    return {
      snapshot,
      readResolver() {
        resolver ??= buildResolver();
        return resolver;
      },
    };

    async function buildResolver(): Promise<ResolverStatus> {
      const { startedAt, endedAt, duration, name } = snapshot.contest;
      if (startedAt === null || endedAt === null) return { status: 'waiting', message: '比賽尚未結束。' };

      const freezeDuration = seconds(contest.scoreboard_freeze_duration);
      const scheduledFreeze = duration !== null && freezeDuration !== null && freezeDuration > 0
        ? startedAt + (duration - freezeDuration) * 1000 : null;
      const frozenAt = timestamp(state.frozen) ?? scheduledFreeze;
      if (frozenAt === null || frozenAt < startedAt || frozenAt >= endedAt) {
        return { status: 'waiting', message: '沒有可用的封榜時間。' };
      }
      if (rankings.some(row => Object.values(row.problems).some(result => result.pending > 0))) {
        return { status: 'waiting', message: '尚有提交待評測。' };
      }
      if (rankings.length === 0) return { status: 'waiting', message: 'Sort order 0–1 目前沒有可開榜的隊伍。' };

      const [score, compile, penalty] = await Promise.all([
        get<{ score_in_seconds?: boolean }>('config', { root: true, query: { name: 'score_in_seconds' } }),
        get<{ compile_penalty?: boolean }>('config', { root: true, query: { name: 'compile_penalty' } }),
        typeof contest.penalty_time === 'number' ? Promise.resolve({ penalty_time: contest.penalty_time })
          : get<{ penalty_time?: number }>('config', { root: true, query: { name: 'penalty_time' } }),
      ]);
      if (typeof score?.score_in_seconds !== 'boolean' || typeof compile?.compile_penalty !== 'boolean' ||
        typeof penalty?.penalty_time !== 'number') {
        return { status: 'waiting', message: 'DOMjudge 未提供重建封榜所需的罰時設定。' };
      }
      const attempts = submissions.flatMap(submission => {
        const relative = seconds(submission.contest_time);
        const submittedAt = timestamp(submission.time) ?? (relative === null ? null : startedAt + relative * 1000);
        const verdict = latest.get(String(submission.id))?.judgement_type_id;
        if (submittedAt === null || submission.valid === false) return [];
        return [{ teamId: String(submission.team_id), problemId: String(submission.problem_id), submittedAt, verdict: verdict ?? '' }];
      });
      return reconstructResolver({
        contestName: name, startedAt, endedAt, frozenAt, problems: snapshot.problems, final: rankings, attempts,
        scoreInSeconds: score.score_in_seconds, compilePenalty: compile.compile_penalty, penaltyMinutes: penalty.penalty_time,
      });
    }
  };
}

let source: ReturnType<typeof createSource> | undefined;
let pending: Promise<SourceData> | undefined;
let cached: { data: SourceData; until: number } | undefined;

export async function dashboardResponse(env: Env, method = 'GET', view: 'live' | 'resolver' = 'live') {
  const headers = { 'cache-control': 'no-store' };
  if (method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, allow: 'GET' } });
  try {
    if (!source) {
      const config = contestConfig(env);
      if (!config) return Response.json({ mode: 'demo' }, { headers });
      source = createSource(config);
    }
    if (!cached || cached.until < Date.now()) {
      pending ??= source()
        .then(data => { cached = { data, until: Date.now() + 1800 }; return data; })
        .finally(() => { pending = undefined; });
      await pending;
    }
    const result = cached?.data;
    const data = view === 'resolver' ? await result?.readResolver() : result?.snapshot;
    return Response.json({ mode: 'live', data }, { headers });
  } catch (error) {
    return Response.json({
      error: error instanceof Error ? error.message : 'DOMjudge 資料讀取失敗。',
    }, { status: 502, headers });
  }
}
