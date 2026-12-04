export type DOMjudgeEnv = Record<string, string | undefined>;
export type Id = string | number;
export interface SubmissionDto {
  id: Id;
  team_id: Id;
  problem_id: Id;
  language_id: Id;
  time: string;
  contest_time: string;
  valid?: boolean;
}
export interface Judgement {
  id: Id;
  submission_id: Id;
  judgement_type_id?: string | null;
  start_time?: string;
  current?: boolean;
  valid?: boolean;
  max_run_time?: number | null;
}
export interface Run { id: Id; judgement_id: Id; ordinal?: number; judgement_type_id?: string | null }
export interface Team { id: Id; name: string; display_name?: string; group_ids?: Id[]; hidden?: boolean }
export interface Problem {
  id: Id;
  label: string;
  name?: string;
  ordinal?: number;
  test_data_count?: number;
  rgb?: string | null;
}
export interface Named { id: Id; name: string }
export interface Group { id: Id; sortorder?: number; hidden?: boolean }
export interface ContestDto {
  id: Id; name: string; formal_name?: string; start_time?: string; duration?: string;
  scoreboard_freeze_duration?: string; penalty_time?: number;
}
export interface State { started?: string; ended?: string; frozen?: string; thawed?: string }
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
export interface Scoreboard {
  state?: State;
  rows: {
    team_id: Id;
    rank: number;
    score: { num_solved: number; total_time?: number | null; total_runtime?: number | null };
    problems?: ScoreboardProblem[];
  }[];
}

export function contestConfig(env: DOMjudgeEnv) {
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

export type Config = NonNullable<ReturnType<typeof contestConfig>>;
export function createDOMjudgeApi({ base, user, password, id }: Config) {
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

  return { get, readContest };
}
