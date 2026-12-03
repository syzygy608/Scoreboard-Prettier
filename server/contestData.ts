import type { Contest } from '../src/model';
import type { ContestDto, Judgement, State, SubmissionDto } from './domjudgeApi';

function timestamp(value?: string) {
  const result = value ? Date.parse(value) : NaN;
  return Number.isFinite(result) ? result : null;
}

function seconds(value?: string) {
  if (!value || !/^\d+:\d\d:\d\d(?:\.\d+)?$/.test(value)) return null;
  const [h, m, s] = value.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

export function readContestTimes(info: ContestDto, state: State, scoreboardStates: State[]) {
  const states = [state, ...scoreboardStates];
  const now = Date.now();
  const reportedStart = states.map(current => timestamp(current.started)).find(time => time !== null);
  const startedAt = reportedStart ?? timestamp(info.start_time);
  const hasStarted = reportedStart !== undefined && reportedStart <= now;
  const duration = seconds(info.duration);
  const freezeDuration = seconds(info.scoreboard_freeze_duration);
  const canScheduleFreeze = startedAt !== null && duration !== null && freezeDuration !== null &&
    freezeDuration > 0 && freezeDuration <= duration;
  const scheduledFreeze = canScheduleFreeze ? startedAt + (duration - freezeDuration) * 1000 : null;
  const frozenAt = states.map(current => timestamp(current.frozen)).find(time => time !== null) ?? scheduledFreeze;
  const cutoff = frozenAt !== null && frozenAt <= now ? frozenAt : null;
  const frozen = !states.some(current => current.thawed) &&
    (cutoff !== null || states.some(current => current.frozen));
  const contest: Contest = {
    name: info.formal_name || info.name,
    startedAt,
    hasStarted,
    duration,
    endedAt: timestamp(state.ended),
    frozen,
  };
  return { contest, frozenAt, cutoff };
}

const compareIds = (a: string | number, b: string | number) =>
  String(a).localeCompare(String(b), undefined, { numeric: true });

function latestJudgements(judgements: Judgement[]) {
  const latest = new Map<string, Judgement>();
  for (const judgement of judgements) {
    if (judgement.current === false || judgement.valid === false) continue;
    const key = String(judgement.submission_id);
    const previous = latest.get(key);
    if (!previous) {
      latest.set(key, judgement);
      continue;
    }
    const order = (timestamp(judgement.start_time) ?? 0) - (timestamp(previous.start_time) ?? 0) ||
      compareIds(judgement.id, previous.id);
    if (order > 0) latest.set(key, judgement);
  }
  return latest;
}

export function normalizeSubmissions(submissions: SubmissionDto[], judgements: Judgement[], startedAt: number | null) {
  const latest = latestJudgements(judgements);
  return submissions.map(submission => {
    const id = String(submission.id);
    const elapsed = seconds(submission.contest_time);
    const submittedAt = timestamp(submission.time) ??
      (startedAt === null || elapsed === null ? null : startedAt + elapsed * 1000);
    return {
      id,
      teamId: String(submission.team_id),
      problemId: String(submission.problem_id),
      languageId: String(submission.language_id),
      time: submission.contest_time?.split('.')[0] ?? '',
      valid: submission.valid !== false,
      elapsed,
      submittedAt,
      judgement: latest.get(id),
    };
  });
}

type ContestSubmission = ReturnType<typeof normalizeSubmissions>[number];

export function newestSubmissionFirst(a: ContestSubmission, b: ContestSubmission) {
  return (b.submittedAt ?? 0) - (a.submittedAt ?? 0) ||
    (b.elapsed ?? 0) - (a.elapsed ?? 0) || compareIds(b.id, a.id);
}
