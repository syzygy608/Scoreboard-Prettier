export interface Contest {
  name: string;
  startedAt: number | null;
  hasStarted?: boolean;
  duration: number | null;
  endedAt: number | null;
  frozen: boolean;
}

export const sortOrders = [0, 1] as const;
export type SortOrder = (typeof sortOrders)[number];

export interface Ranking {
  id: string;
  name: string;
  rank: number;
  sortOrder: SortOrder;
  hidden?: boolean;
  solved: number;
  penalty: number | null;
  runtime?: number | null;
  problems: Record<string, ProblemResult>;
}

export interface BoardProblem {
  id: string;
  label: string;
  name: string | null;
  balloonColor?: string;
}

export interface ProblemResult {
  judged: number;
  pending: number;
  sealed?: number;
  solved: boolean;
  firstToSolve: boolean;
  time: number | null;
  runtime: number | null;
}

export const emptyProblemResult: Readonly<ProblemResult> = {
  judged: 0, pending: 0, solved: false, firstToSolve: false, time: null, runtime: null,
};

export interface Submission {
  id: string;
  teamId: string;
  team: string;
  sortOrder: SortOrder;
  hidden?: boolean;
  problem: string;
  language: string;
  time: string;
  sealed?: boolean;
  verdict: string | null;
  verdictName: string | null;
  judgementId: string | null;
  completed: number | null;
  total: number | null;
}

export interface Snapshot {
  contest: Contest;
  problems: BoardProblem[];
  rankings: Ranking[];
  standingsMessage?: string;
  submissions: Submission[];
  totalSubmissions: number;
  pendingSubmissions: number;
}

export function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
    .map(part => String(part).padStart(2, '0')).join(':');
}

export const formatNumber = new Intl.NumberFormat('zh-TW').format;

export const verdictLabels: Record<string, string> = {
  AC: '通過', WA: '答案錯誤', TLE: '超過時間限制', TL: '超過時間限制',
  RTE: '執行錯誤', RE: '執行錯誤', CE: '編譯錯誤', MLE: '超過記憶體限制',
  OL: '超過輸出限制', NO: '無輸出', JE: '評測錯誤', PE: '格式錯誤',
};
