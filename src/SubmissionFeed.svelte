<script lang="ts">
  import Icon from './Icon.svelte';
  import SubmissionCard from './SubmissionCard.svelte';
  import type { Snapshot } from './model';
  import { ui } from './styles';

  let { snapshot, error, addDemoSubmission }: {
    snapshot: Snapshot | null;
    error: string;
    addDemoSubmission?: () => void;
  } = $props();

  const filters = [
    { key: 'all', title: '全部' },
    { key: 'pending', title: '評測中' },
    { key: 'accepted', title: '已通過' },
  ] as const;

  let filter = $state<(typeof filters)[number]['key']>('all');
  const submissions = $derived((snapshot?.submissions ?? []).filter(submission => {
    if (filter === 'pending') return !submission.sealed && submission.verdict === null;
    if (filter === 'accepted') return submission.verdict === 'AC';
    return true;
  }));
  const emptyMessage = $derived.by(() => {
    if (snapshot) return '這個篩選條件目前沒有提交';
    return error ? '等待 DOMjudge 資料' : '正在同步提交資料';
  });
</script>

<section id="submission-feed" {...ui.panel} aria-labelledby="submission-title">
  <div {...ui.panelHeader}>
    <div {...ui.sectionIcon}><Icon name="pulse" size={16} /></div>
    <div {...ui.panelTitle}>
      <h2 {...ui.sectionTitle} id="submission-title">提交動態</h2>
      <p {...ui.sectionSub}>{addDemoSubmission ? '模擬評測資料' : '最近提交與評測中的紀錄'}</p>
    </div>
    {#if addDemoSubmission}
      <button {...ui.button} type="button" onclick={addDemoSubmission}>
        <Icon name="plus" size={16} />模擬提交
      </button>
    {/if}
  </div>
  <div {...ui.filters} role="group" aria-label="篩選提交">
    {#each filters as option (option.key)}
      <button {...ui.tab(filter === option.key)} type="button" aria-pressed={filter === option.key}
        onclick={() => { filter = option.key; }}>{option.title}</button>
    {/each}
  </div>

  <div {...ui.feedRows}>
    {#each submissions as entry (entry.id)}
      <SubmissionCard submission={entry} />
    {:else}
      <div {...ui.empty}>
        <Icon name="send" size={24} />
        <p {...ui.emptyText}>{emptyMessage}</p>
      </div>
    {/each}
  </div>
</section>
