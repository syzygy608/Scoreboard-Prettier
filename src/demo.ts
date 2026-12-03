import { clock, sortOrders, type ProblemResult, type Ranking, type Snapshot, type Submission } from './model';
import type { ResolverData, Reveal } from './resolver';

type DemoTeam = Omit<Ranking, 'penalty' | 'problems'> & { penalty: number };

const teams: DemoTeam[] = [
  { id: '1', rank: 1, sortOrder: 0, name: 'Segmentation Folklore', solved: 7, penalty: 356 },
  { id: '2', rank: 2, sortOrder: 0, name: 'Runtime Terror', solved: 6, penalty: 287 },
  { id: '3', rank: 3, sortOrder: 0, name: 'Ctrl Alt Defeat', solved: 6, penalty: 312 },
  { id: '4', rank: 4, sortOrder: 0, name: 'The Binary Bunch', solved: 6, penalty: 348 },
  { id: '5', rank: 5, sortOrder: 0, name: 'Stack Overflowers', solved: 5, penalty: 205 },
  { id: '6', rank: 1, sortOrder: 1, name: 'Undefined Behavior', solved: 5, penalty: 271 },
  { id: '7', rank: 2, sortOrder: 1, name: 'Off By One', solved: 4, penalty: 198 },
  { id: '8', rank: 3, sortOrder: 1, hidden: true, name: 'No Time to Compile', solved: 4, penalty: 237 },
];

const problems = Array.from('ABCDEFGHIJKL', label => ({ id: label, label, name: null }));
const solvedProblems = ['ABCDEGI', 'ABCDGH', 'ABCDEG', 'ABCDEG', 'ABCDE', 'ABCDF', 'ABDE', 'ABDF'];
const emptyResult: ProblemResult = { judged: 0, pending: 0, solved: false, firstToSolve: false, time: null, runtime: null };

function submission(id: number, team: DemoTeam, problem: string, language: string, time: string, verdict: string | null, completed: number, total: number): Submission {
  return { id: String(id), teamId: team.id, team: team.name, sortOrder: team.sortOrder, hidden: team.hidden, problem, language, time, verdict, verdictName: null, judgementId: String(id), completed, total };
}

function contestMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function createDemo() {
  const startedAt = Date.now() - 8124000;
  let lastId = 247;
  let submissions = [
    submission(247, teams[4], 'F', 'C++17', '02:15:21', null, 7, 12),
    submission(246, teams[6], 'C', 'Python 3', '02:15:18', null, 2, 8),
    submission(245, teams[1], 'G', 'C++17', '02:14:57', 'AC', 16, 16),
    submission(244, teams[3], 'H', 'Java 21', '02:14:32', 'WA', 5, 12),
    submission(243, teams[0], 'I', 'C++17', '02:13:46', 'AC', 10, 10),
    submission(242, teams[5], 'E', 'Python 3', '02:13:01', 'TLE', 3, 9),
    submission(241, teams[2], 'F', 'C++17', '02:12:37', 'WA', 4, 12),
  ];
  let rankings = teams.map((team, index) => {
    const solved = Array.from(solvedProblems[index]);
    const known = submissions.find(entry => entry.teamId === team.id && entry.verdict === 'AC');
    const knownTime = known ? contestMinutes(known.time) : 0;
    let remainingProblems = solved.length - Number(Boolean(known));
    let remainingTime = team.penalty - knownTime;
    const cells: Record<string, ProblemResult> = Object.fromEntries(solved.map(id => {
      let time = knownTime;
      if (id !== known?.problem) {
        time = Math.floor(remainingTime / remainingProblems);
        remainingTime -= time;
        remainingProblems--;
      }
      return [id, { ...emptyResult, judged: 1, solved: true, time }];
    }));
    return { ...team, problems: cells };
  });
  const outcomes = new Map([['247', 'AC'], ['246', 'WA']]);
  const firstSolves = new Set<string>();
  for (const entry of submissions) {
    const team = rankings.find(row => row.id === entry.teamId);
    if (!team || entry.verdict === 'AC') continue;
    team.problems[entry.problem] = { ...emptyResult, judged: entry.verdict ? 1 : 0, pending: entry.verdict ? 0 : 1 };
  }
  for (const problem of problems) {
    const first = rankings
      .map(team => team.problems[problem.id])
      .filter(cell => cell?.solved)
      .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity))[0];
    if (first) {
      first.firstToSolve = true;
      firstSolves.add(problem.id);
    }
  }

  function read(): Snapshot {
    return {
      contest: { name: '北區大專程式競賽', startedAt, duration: 18000, endedAt: null, frozen: false },
      problems,
      rankings, submissions, totalSubmissions: lastId,
      pendingSubmissions: submissions.filter(entry => !entry.verdict).length,
    };
  }

  function add() {
    const next = lastId - 247;
    const team = teams[(next + 5) % teams.length];
    const problem = 'CDEFGHIJKL'[next % 10];
    const time = clock((Date.now() - startedAt) / 1000);
    const entry = submission(++lastId, team, problem, next % 3 ? 'C++17' : 'Python 3', time, null, 0, 8 + next % 8);
    outcomes.set(entry.id, ['AC', 'WA', 'AC', 'TLE', 'AC'][next % 5]);
    submissions = [entry, ...submissions.filter((entry, index) => index < 39 || !entry.verdict)];
    rankings = rankings.map(row => {
      if (row.id !== entry.teamId) return row;
      const current = row.problems[entry.problem] ?? emptyResult;
      if (current.solved) return row;
      return { ...row, problems: { ...row.problems, [entry.problem]: { ...current, pending: current.pending + 1 } } };
    });
    return read();
  }

  function tick() {
    submissions = submissions.map(entry => {
      if (entry.verdict || entry.total === null) return entry;
      const outcome = outcomes.get(entry.id) ?? 'WA';
      const target = outcome === 'AC' ? entry.total : Math.ceil(entry.total * .65);
      const completed = Math.min(target, (entry.completed ?? 0) + 1);
      if (completed < target) return { ...entry, completed };
      outcomes.delete(entry.id);
      const time = contestMinutes(entry.time);
      const groupRanks = sortOrders.map(() => 0);
      rankings = rankings.map(team => {
        if (team.id !== entry.teamId) return team;
        const current = team.problems[entry.problem] ?? emptyResult;
        if (current.solved) return team;
        const accepted = outcome === 'AC';
        const firstToSolve = accepted && !firstSolves.has(entry.problem);
        if (accepted) firstSolves.add(entry.problem);
        const result = {
          ...current, solved: accepted, firstToSolve, time: accepted ? time : null,
          judged: current.judged + 1, pending: Math.max(0, current.pending - 1),
        };
        return {
          ...team, solved: team.solved + Number(accepted),
          penalty: team.penalty + (accepted ? time + 20 * current.judged : 0),
          problems: { ...team.problems, [entry.problem]: result },
        };
      }).sort((a, b) => a.sortOrder - b.sortOrder || b.solved - a.solved || a.penalty - b.penalty)
        .map(team => ({ ...team, rank: ++groupRanks[team.sortOrder] }));
      return { ...entry, completed, verdict: outcome };
    });
    return read();
  }

  return { read, add, tick };
}

export function createResolverDemo(): ResolverData {
  const demo = createDemo();
  const frozen = demo.read();
  for (let i = 0; i < 7; i++) {
    demo.add();
    for (let run = 0; run < 15; run++) demo.tick();
  }
  const final = demo.read().rankings;
  const finalById = new Map(final.map(team => [team.id, team]));
  const reveals: Reveal[] = [];
  const initial = frozen.rankings.map(team => {
    const answer = finalById.get(team.id);
    if (!answer) return team;
    const cells = { ...team.problems };
    for (const problem of frozen.problems) {
      const before = cells[problem.id] ?? emptyResult;
      const after = answer.problems[problem.id];
      if (!after || before.solved || after.judged === before.judged) continue;
      cells[problem.id] = { ...before, pending: Math.max(1, after.judged - before.judged) };
      reveals.push({
        teamId: team.id,
        problemId: problem.id,
        result: after,
        solvedDelta: Number(after.solved),
        penaltyDelta: after.solved ? (after.time ?? 0) + 20 * Math.max(0, after.judged - 1) : 0,
      });
    }
    return { ...team, problems: cells };
  });
  return {
    contestName: frozen.contest.name,
    frozenAt: Date.now(),
    problems: frozen.problems,
    initial,
    final,
    reveals,
  };
}
