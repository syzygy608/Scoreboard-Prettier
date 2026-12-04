import { expect, spyOn, test } from 'bun:test';
import type { Snapshot } from '../src/model';
import type { ResolverStatus } from '../src/resolver';
import { createDashboardHandler } from './domjudge';
import { buildFrozenStandings } from './frozenStandings';

test('live rankings and submissions conceal jury results until DOMjudge thaws', async () => {
  const startedAt = Date.parse('2026-12-01T01:00:00Z');
  const time = (minutes: number) => new Date(startedAt + minutes * 60000).toISOString();
  let now = startedAt - 60000;
  let hasScoringConfig = true;
  const state: { started?: string; frozen?: string; ended?: string; thawed?: string } = {};
  const submissions = [
    { id: '1', team_id: 'a', problem_id: 'A', language_id: 'cpp', time: time(12), contest_time: '00:12:00' },
    { id: '2', team_id: 'b', problem_id: 'A', language_id: 'cpp', time: time(60), contest_time: '01:00:00' },
    { id: '3', team_id: 'b', problem_id: 'B', language_id: 'cpp', time: '', contest_time: '01:05:00' },
  ];
  const judgement = (submissionId: string) => ({
    id: 'j' + submissionId, submission_id: submissionId, judgement_type_id: 'AC',
  });
  const cell = (problemId: string, minutes: number) => ({
    problem_id: problemId, num_judged: 1, num_pending: 0, solved: true, time: minutes,
  });
  const rowA = { team_id: 'a', rank: 1, score: { num_solved: 1, total_time: 12 }, problems: [cell('A', 12)] };
  const rowB = { team_id: 'b', rank: 2, score: { num_solved: 0, total_time: 0 }, problems: [] };
  const finalRows = [
    { ...rowB, rank: 1, score: { num_solved: 2, total_time: 125 }, problems: [cell('A', 60), cell('B', 65)] },
    { ...rowA, rank: 2 },
  ];
  const env = {
    DOMJUDGE_API_URL: 'https://domjudge.invalid/api/v4',
    DOMJUDGE_USERNAME: 'test', DOMJUDGE_PASSWORD: 'test', DOMJUDGE_CONTEST_ID: 'contest',
    PROBLEM_BALLOON_COLORS: '{"A":"#ffffff","B":"invalid"}',
    RESOLVER_PIN: '001234',
  };
  const readDashboard = createDashboardHandler(env);
  const clock = spyOn(Date, 'now').mockImplementation(() => now);
  const requests: URL[] = [];
  const fetchMock = spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = new URL(String(input));
    requests.push(url);
    const endpoint = url.pathname.split('/').at(-1);
    switch (endpoint) {
      case 'contest': return Response.json({
        name: 'Freeze test', start_time: time(0), duration: '02:00:00', scoreboard_freeze_duration: '01:00:00', penalty_time: 20,
      });
      case 'teams': return Response.json([{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta', hidden: true }]);
      case 'problems': return Response.json([
        { id: 'A', label: 'A1', test_data_count: 8, rgb: '#123456' },
        { id: 'B', label: 'B', test_data_count: 6, rgb: '#fff000fff' },
        { id: 'C', label: 'C', rgb: 'invalid' },
        { id: 'D', label: 'D', rgb: '#f04' },
        { id: 'E', label: 'E', rgb: null },
        { id: 'F', label: 'F', rgb: '#2563eb' },
      ]);
      case 'languages': return Response.json([{ id: 'cpp', name: 'C++' }]);
      case 'judgement-types': return Response.json([{ id: 'AC', name: 'Accepted' }]);
      case 'groups': return Response.json([]);
      case 'state': return Response.json(state);
      case 'config': return hasScoringConfig
        ? Response.json({ [url.searchParams.get('name') ?? '']: false })
        : new Response(null, { status: 403 });
      case 'submissions': return Response.json(now < startedAt + 60 * 60000 ? submissions.slice(0, 1) : submissions);
      case 'judgements': return Response.json(now < startedAt + 60 * 60000 ? [judgement('1')] : submissions.map(item => judgement(item.id)));
      case 'scoreboard': {
        expect(url.searchParams.get('public')).not.toBe('true');
        expect(url.searchParams.get('allteams')).toBe('true');
        const rows = now < startedAt + 60 * 60000 ? [rowA, rowB] : finalRows;
        return Response.json({ state, rows: url.searchParams.get('sortorder') === '0' ? rows : [] });
      }
      default: throw new Error('Unexpected DOMjudge endpoint: ' + endpoint);
    }
  });

  async function readLive() {
    const response = await readDashboard();
    const payload = await response.json() as { mode: string; data: Snapshot };
    expect(payload.mode).toBe('live');
    return payload.data;
  }

  try {
    const [preStart, sameSnapshot] = await Promise.all([readLive(), readLive()]);
    expect(sameSnapshot).toEqual(preStart);
    expect(requests.filter(url => url.pathname.endsWith('/submissions'))).toHaveLength(1);
    expect(preStart.problems).toEqual([]);
    expect(preStart.rankings.every(team => !Object.keys(team.problems).length)).toBe(true);
    expect(preStart.submissions).toEqual([]);
    expect(preStart.contest).toMatchObject({ hasStarted: false, startedAt });

    now = startedAt + 30 * 60000;
    state.started = time(0);
    const before = await readLive();
    expect(before.contest.hasStarted).toBe(true);
    expect(before.problems).toEqual([
      { id: 'A', label: 'A1', name: null, balloonColor: '#ffffff' },
      { id: 'B', label: 'B', name: null, balloonColor: '#ff00ff' },
      { id: 'C', label: 'C', name: null },
      { id: 'D', label: 'D', name: null, balloonColor: '#f04' },
      { id: 'E', label: 'E', name: null },
      { id: 'F', label: 'F', name: null, balloonColor: '#2563eb' },
    ]);
    expect(before.contest.frozen).toBe(false);
    expect(before.rankings.map(team => [team.id, team.rank, team.solved])).toEqual([['a', 1, 1], ['b', 2, 0]]);

    // The schedule covers the transition even if the state endpoint has not published it yet.
    now = startedAt + 65 * 60000;
    const frozen = await readLive();
    expect(frozen.contest.frozen).toBe(true);
    expect(frozen.rankings.map(team => [team.id, team.rank, team.solved, team.penalty]))
      .toEqual([['a', 1, 1, 12], ['b', 2, 0, 0]]);
    expect(frozen.rankings[1].hidden).toBe(true);
    expect(frozen.rankings[1].problems).toMatchObject({
      A: { sealed: 1, judged: 0, pending: 0, solved: false, time: null },
      B: { sealed: 1, judged: 0, pending: 0, solved: false, time: null },
    });
    expect(frozen.submissions.slice(0, 2)).toEqual(
      ['3', '2'].map(id => expect.objectContaining({
        id, sealed: true, verdict: null, verdictName: null, judgementId: null, completed: null, total: null,
      })),
    );
    expect(frozen.submissions[2]).toMatchObject({ id: '1', sealed: false, verdict: 'AC' });
    expect(frozen.pendingSubmissions).toBe(0);
    expect(requests.some(url => url.pathname.endsWith('/runs'))).toBe(false);

    now = startedAt + 121 * 60000;
    state.frozen = time(60);
    state.ended = time(120);
    const requestCount = requests.length;
    expect((await readDashboard({ view: 'resolver' })).status).toBe(401);
    expect((await readDashboard({ view: 'resolver', pin: '1234' })).status).toBe(401);
    const access = await readDashboard({ view: 'resolver', method: 'POST', pin: env.RESOLVER_PIN });
    expect(await access.json()).toEqual({ data: { authorized: true } });
    expect(requests).toHaveLength(requestCount);

    const response = await readDashboard({ view: 'resolver', pin: env.RESOLVER_PIN });
    const { data: resolver } = await response.json() as { data: ResolverStatus };
    expect(resolver.status).toBe('ready');
    if (resolver.status !== 'ready') throw new Error('Expected resolver data');
    expect(resolver.data.problems).toEqual(before.problems);
    expect(resolver.data.final[0]).toMatchObject({ id: 'b', solved: 2, rank: 1 });
    expect((await readLive()).rankings[0]).toMatchObject({ id: 'a', solved: 1, rank: 1 });

    now = startedAt + 122 * 60000;
    hasScoringConfig = false;
    const missingRules = await readLive();
    expect(missingRules.rankings).toEqual([]);
    expect(missingRules.standingsMessage).toBeTruthy();
    expect(missingRules.submissions[0]).toMatchObject({ sealed: true, verdict: null });

    now = startedAt + 123 * 60000;
    state.thawed = time(123);
    const thawed = await readLive();
    expect(thawed.contest.frozen).toBe(false);
    expect(thawed.rankings[0]).toMatchObject({ id: 'b', rank: 1, solved: 2 });
    expect(thawed.submissions[0]).toMatchObject({ id: '3', verdict: 'AC', sealed: false });
  } finally {
    clock.mockRestore();
    fetchMock.mockRestore();
  }
});

test('resolver rejects access without a PIN configured and limits repeated guesses', async () => {
  const readWithoutPin = createDashboardHandler({});
  expect((await readWithoutPin({ view: 'resolver' })).status).toBe(503);
  expect(await (await readWithoutPin()).json()).toEqual({ mode: 'demo' });

  const readDashboard = createDashboardHandler({ RESOLVER_PIN: '000123' });
  const request = { view: 'resolver' as const, clientAddress: 'test-host', pin: 'wrong' };
  for (let attempt = 0; attempt < 8; attempt++) {
    expect((await readDashboard(request)).status).toBe(401);
  }
  const denied = await readDashboard({ ...request, pin: '000123' });
  expect(denied.status).toBe(429);
  expect(denied.headers.get('retry-after')).toBeTruthy();
  const allowed = await readDashboard({ ...request, clientAddress: 'another-host', pin: '000123' });
  expect(await allowed.json()).toEqual({ mode: 'demo' });
});

test('runtime ranking uses the fastest pre-freeze AC and masks a faster later AC', () => {
  const jury = [{
    id: 'a', name: 'Alpha', rank: 1, sortOrder: 0 as const, solved: 1, penalty: null, runtime: 0.01,
    problems: { A: { judged: 1, pending: 0, solved: true, firstToSolve: true, time: null, runtime: 0.01 } },
  }];
  const attempt = { teamId: 'a', problemId: 'A', verdict: 'AC', sealed: false };
  const rules = { scoreInSeconds: false, compilePenalty: false, penaltyMinutes: 20 };
  const result = buildFrozenStandings(jury, [
    { ...attempt, submittedAt: 60000, runtime: 0.75 },
    { ...attempt, submittedAt: 120000, runtime: 0.5 },
    { ...attempt, submittedAt: 180000, runtime: 0.01, sealed: true },
    { ...attempt, problemId: 'B', submittedAt: null, runtime: null, sealed: true },
  ], 0, rules);

  expect(result?.[0]).toMatchObject({
    solved: 1, runtime: 0.5, problems: {
      A: { time: 1, runtime: 0.5, solved: true },
      B: { time: null, runtime: null, sealed: 1, solved: false },
    },
  });
});
