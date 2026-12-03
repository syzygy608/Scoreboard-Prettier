<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import ContestHeader from './ContestHeader.svelte';
  import Icon from './Icon.svelte';
  import Scoreboard from './Scoreboard.svelte';
  import SubmissionFeed from './SubmissionFeed.svelte';
  import { formatNumber, type Snapshot, type Submission } from './model';
  import { rankChanges } from './ranking';
  import { ui } from './styles';

  let { title, snapshot, error, reducedMotion, addDemoSubmission, toggleDemoFreeze }: {
    title: string;
    snapshot: Snapshot | null;
    error: string;
    reducedMotion: boolean;
    addDemoSubmission?: () => void;
    toggleDemoFreeze?: () => void;
  } = $props();

  const rankChangeMs = 6500;
  const notificationMs = 1750;

  let previousSnapshot: Snapshot | null = null;
  let moves = $state<Record<string, number>>({});
  let accepted = $state<Submission[]>([]);
  const rankTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const notificationTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const stats = $derived([
    { label: '累計提交', value: snapshot?.totalSubmissions, icon: 'send', tone: 'submissions' },
    { label: '評測中', value: snapshot?.pendingSubmissions, icon: 'pulse', tone: 'pending' },
    { label: '上榜隊伍', value: snapshot?.standingsMessage ? undefined : snapshot?.rankings.length, icon: 'trophy', tone: 'teams' },
  ] as const);

  function showRankChanges(previous: Snapshot, current: Snapshot) {
    for (const [teamId, delta] of Object.entries(rankChanges(previous.rankings, current.rankings))) {
      moves[teamId] = delta;
      clearTimeout(rankTimers.get(teamId));
      rankTimers.set(teamId, setTimeout(() => {
        delete moves[teamId];
        rankTimers.delete(teamId);
      }, rankChangeMs));
    }
  }

  function notifyAccepted(submission: Submission) {
    const { id } = submission;
    accepted = [...accepted.filter(item => item.id !== id), submission].slice(-3);
    clearTimeout(notificationTimers.get(id));
    notificationTimers.set(id, setTimeout(() => {
      accepted = accepted.filter(item => item.id !== id);
      notificationTimers.delete(id);
    }, notificationMs));
  }

  function showNewAcceptances(previous: Snapshot, current: Snapshot) {
    const previousVerdicts = new Map(previous.submissions.map(submission => [submission.id, submission.verdict]));
    const hasNewSubmissions = current.totalSubmissions > previous.totalSubmissions;

    for (const submission of current.submissions) {
      if (submission.sealed || submission.verdict !== 'AC' || previousVerdicts.get(submission.id) === 'AC') continue;
      if (previousVerdicts.has(submission.id) || hasNewSubmissions) notifyAccepted(submission);
    }
  }

  function clearAnimations() {
    for (const timers of [rankTimers, notificationTimers]) {
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    }
  }

  $effect(() => {
    const current = snapshot;
    // Only a new snapshot should trigger comparisons, even when a notification expires.
    untrack(() => {
      if (previousSnapshot && current) {
        if (previousSnapshot.contest.frozen === current.contest.frozen) {
          showRankChanges(previousSnapshot, current);
          showNewAcceptances(previousSnapshot, current);
        } else {
          clearAnimations();
          moves = {};
          accepted = [];
        }
      }
      previousSnapshot = current;
    });
  });

  onDestroy(clearAnimations);
</script>

<ContestHeader {title} contest={snapshot?.contest} />

{#if error}
  <div {...ui.error} role="status">
    <Icon name="alert" />
    {error} {snapshot ? '目前顯示上次同步的資料。' : '稍後會自動重試。'}
  </div>
{/if}

<section {...ui.stats} aria-label="競賽概況">
  {#each stats as stat (stat.label)}
    <div {...ui.stat}>
      <span {...ui.statIcon(stat.tone)}>
        <Icon name={stat.icon} size={15} />
      </span>
      <div>
        <div {...ui.statLabel}>{stat.label}</div>
        <strong {...ui.statValue}>{stat.value === undefined ? '—' : formatNumber(stat.value)}</strong>
      </div>
    </div>
  {/each}
</section>

<div {...ui.dashboardJump}>
  <a {...ui.jumpLink} href="#submission-feed">跳到提交動態 <Icon name="down" size={14} /></a>
</div>

<div {...ui.dashboardColumns}>
  <Scoreboard {snapshot} {error} {moves} {reducedMotion} {toggleDemoFreeze} />
  <SubmissionFeed {snapshot} {error} {addDemoSubmission} />
</div>

<div {...ui.celebrations} aria-live="polite">
  {#each accepted as submission (submission.id)}
    <div {...ui.celebration} in:fly={{ y: reducedMotion ? 0 : 56, duration: reducedMotion ? 0 : 360 }}
      out:fly={{ y: reducedMotion ? 0 : -150, duration: reducedMotion ? 0 : 580 }}>
      <div {...ui.clockIcon}><Icon name="up" size={23} /></div>
      <div>
        <strong {...ui.celebrationName}>{submission.team}</strong>
        <div {...ui.celebrationDesc}>
          題目 {submission.problem} · <span {...ui.chip(submission.sortOrder)}>Order {submission.sortOrder}</span>
        </div>
      </div>
      <span {...ui.celebrationVerdict}>AC</span>
    </div>
  {/each}
</div>
