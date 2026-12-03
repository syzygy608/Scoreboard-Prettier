<script lang="ts">
  import Icon from './Icon.svelte';
  import { verdictLabels, type Submission } from './model';
  import { ui } from './styles';

  let { submission }: { submission: Submission } = $props();

  const total = $derived(submission.total ?? 0);
  const known = $derived(submission.completed !== null && total > 0);
  const completed = $derived(known ? Math.min(submission.completed ?? 0, total) : submission.completed ?? 0);
  const progressWidth = $derived(known ? (completed / total) * 100 + '%' : '35%');
  const verdictLabel = $derived(submission.verdict ? verdictLabels[submission.verdict] : undefined);
  const status = $derived(submission.sealed ? 'sealed' :
    !submission.verdict ? 'pending' : submission.verdict === 'AC' ? 'accepted' : 'rejected');
</script>

<article {...ui.entry(status)} data-order={submission.sortOrder}>
  <div {...ui.problemTone(submission.sortOrder)} aria-label={'題目 ' + submission.problem}>{submission.problem}</div>
  <div>
    <div {...ui.entryTeam}>
      <h3 {...ui.teamTitle}>{submission.team}</h3>
      <span {...ui.chip(submission.sortOrder)} data-order={submission.sortOrder}>Order {submission.sortOrder}</span>
      {#if submission.hidden}<span {...ui.hidden()}>未公開</span>{/if}
    </div>
    <p {...ui.entryMeta}><span>#{submission.id}</span><span aria-hidden="true">·</span><span>{submission.language}</span><span aria-hidden="true">·</span><span>{submission.time}</span></p>
  </div>
  {#if submission.sealed}
    <span {...ui.marker('sealed')}><Icon name="lock" size={13} />待揭曉</span>
  {:else if submission.verdict}
    <div {...ui.marker(status)} title={submission.verdictName ?? verdictLabel ?? submission.verdict}>
      <Icon name={submission.verdict === 'AC' ? 'check' : 'close'} size={15} />
      <span>{submission.verdict}</span><span {...ui.verdictText}>{verdictLabel ?? submission.verdictName ?? '評測完成'}</span>
    </div>
  {:else}
    <span {...ui.marker('pending')}><span {...ui.dot} aria-hidden="true"></span>{submission.judgementId ? '評測中' : '等待評測'}</span>
    <div {...ui.progressArea}>
      <div {...ui.progressTrack} role="progressbar" aria-label={submission.team + ' 的評測進度'}
        aria-valuemin={known ? 0 : undefined} aria-valuemax={known ? total : undefined}
        aria-valuenow={known ? completed : undefined}>
        <span {...ui.fill(progressWidth, !known)} aria-hidden="true"></span>
      </div>
      {#if known}<span>{completed} / {total}</span>
      {:else if completed > 0}<span>已完成 {completed} 筆測資</span>{/if}
    </div>
  {/if}
</article>
