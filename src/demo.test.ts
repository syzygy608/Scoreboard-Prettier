import { expect, test } from 'bun:test';
import { createDemo } from './demo';

test('new demo submissions update an unsolved standings cell through judging', () => {
  const demo = createDemo();

  for (let i = 0; i < 12; i++) {
    const before = demo.read();
    const submitted = demo.add();
    const [entry] = submitted.submissions;
    const oldResult = before.rankings.find(team => team.id === entry.teamId)?.problems[entry.problem];
    const pending = submitted.rankings.find(team => team.id === entry.teamId)?.problems[entry.problem];

    expect(entry.verdict).toBeNull();
    expect(pending).toMatchObject({ solved: false, pending: (oldResult?.pending ?? 0) + 1 });

    for (let step = 0; step < 15; step++) demo.tick();
    const judged = demo.read();
    const verdict = judged.submissions.find(submission => submission.id === entry.id)?.verdict;
    const result = judged.rankings.find(team => team.id === entry.teamId)?.problems[entry.problem];

    expect(verdict).toBeTruthy();
    expect(result).toMatchObject({ solved: verdict === 'AC', pending: 0, judged: (oldResult?.judged ?? 0) + 1 });
    for (const team of judged.rankings) {
      expect(team.solved).toBe(Object.values(team.problems).filter(problem => problem.solved).length);
    }
  }
});

test('demo freeze masks new verdicts and standings changes until thaw', () => {
  const demo = createDemo();
  const before = demo.read();
  const frozen = demo.toggleFreeze();
  const [sealed] = frozen.submissions;
  const frozenTeam = frozen.rankings.find(team => team.id === sealed.teamId);
  const beforeTeam = before.rankings.find(team => team.id === sealed.teamId);

  expect(frozen.contest.frozen).toBe(true);
  expect(frozen.totalSubmissions).toBe(before.totalSubmissions + 1);
  expect(frozen.pendingSubmissions).toBe(before.pendingSubmissions);
  expect(sealed).toMatchObject({ sealed: true, verdict: null, judgementId: null, completed: null, total: null });
  expect(frozenTeam?.problems[sealed.problem]).toMatchObject({ sealed: 1, solved: false, pending: 0 });

  const [added] = demo.add().submissions;
  expect(added).toMatchObject({ sealed: true, verdict: null });

  for (let step = 0; step < 15; step++) demo.tick();
  const judged = demo.read();
  expect(judged.submissions.find(entry => entry.id === '247')?.verdict).toBe('AC');
  expect(judged.rankings.find(team => team.id === '5')?.problems.F.solved).toBe(true);
  expect(judged.submissions.find(entry => entry.id === sealed.id)).toEqual(sealed);
  expect(judged.rankings.find(team => team.id === sealed.teamId)).toMatchObject({ solved: beforeTeam?.solved, penalty: beforeTeam?.penalty });

  const thawed = demo.toggleFreeze();
  expect(thawed.contest.frozen).toBe(false);
  expect(thawed.totalSubmissions).toBe(judged.totalSubmissions);
  expect(thawed.submissions.find(entry => entry.id === sealed.id)).toMatchObject({ verdict: 'AC' });
  const thawedResult = thawed.rankings.find(team => team.id === sealed.teamId)?.problems[sealed.problem];
  expect(thawedResult).toMatchObject({ solved: true, pending: 0 });
  expect(thawedResult?.sealed).toBeUndefined();

  const frozenAgain = demo.toggleFreeze();
  expect(frozenAgain.submissions.find(entry => entry.id === sealed.id)?.verdict).toBe('AC');
});
