<script lang="ts">
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fly } from 'svelte/transition';
  import Icon from './Icon.svelte';
  import ContestClock from './ContestClock.svelte';
  import Sigil from './Sigil.svelte';
  import Scoreboard from './Scoreboard.svelte';
  import Resolver from './Resolver.svelte';
  import { ui } from './styles';
  import { createDemo } from './demo';
  import { verdictLabels, type Snapshot, type Submission } from './model';

  const routes = [
    { href: '/', title: '即時評測', icon: 'pulse' },
    { href: '/scoreboard', title: '計分板', icon: 'rank' },
    { href: '/resolver', title: '開榜', icon: 'lock' },
  ];
  const filters = [
    { key: 'all', title: '全部' },
    { key: 'pending', title: '評測中' },
    { key: 'accepted', title: '已通過' },
  ] as const;
  const number = new Intl.NumberFormat('zh-TW');
  const recentChanges = new Map<string, ReturnType<typeof setTimeout>>();
  const celebrationTimers = new Set<ReturnType<typeof setTimeout>>();
  let path = $state(location.pathname.replace(/\/+$/, '') || '/');
  let filter = $state<(typeof filters)[number]['key']>('all');
  let mode = $state<'loading' | 'demo' | 'live'>('loading');
  let snapshot = $state<Snapshot | null>(null);
  let error = $state('');
  let now = $state(Date.now());
  let moves = $state<Record<string, number>>({});
  let celebration = $state<{ key: string; submission: Submission }[]>([]);
  let demo: ReturnType<typeof createDemo> | undefined;
  let reducedMotion = $state(false);

  const route = $derived(routes.find(entry => entry.href === path));
  const isLivePage = $derived(path === '/');
  const elapsed = $derived.by(() => {
    const contest = snapshot?.contest;
    if (contest?.startedAt == null) return null;
    const seconds = ((contest.endedAt ?? now) - contest.startedAt) / 1000;
    return Math.max(0, Math.min(contest.duration ?? Infinity, seconds));
  });
  const remaining = $derived(snapshot?.contest.duration != null && elapsed != null
    ? Math.max(0, snapshot.contest.duration - elapsed) : null);
  const results = $derived((snapshot?.submissions ?? []).filter(entry => {
    if (filter === 'pending') return !entry.verdict;
    if (filter === 'accepted') return entry.verdict === 'AC';
    return true;
  }));
  const stats = $derived([
    { label: '累計提交', value: snapshot ? number.format(snapshot.totalSubmissions) : '—', icon: 'send', tone: 'sand' },
    { label: '評測中', value: snapshot ? number.format(snapshot.pendingSubmissions) : '—', icon: 'pulse', tone: 'orange' },
    { label: '上榜隊伍', value: snapshot ? number.format(snapshot.rankings.length) : '—', icon: 'trophy', tone: 'green' },
  ]);

  function navigate(event: MouseEvent, href: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (href === path) return;
    history.pushState({}, '', href);
    path = href;
    window.scrollTo(0, 0);
  }

  function apply(next: Snapshot) {
    if (snapshot) {
      const previousRanks = new Map(snapshot.rankings.map(row => [row.id, row]));
      const previousResults = new Map(snapshot.submissions.map(entry => [entry.id, entry]));
      for (const row of next.rankings) {
        const before = previousRanks.get(row.id);
        if (!before || before.sortOrder !== row.sortOrder || before.rank === row.rank) continue;
        moves[row.id] = before.rank - row.rank;
        clearTimeout(recentChanges.get(row.id));
        recentChanges.set(row.id, setTimeout(() => {
          delete moves[row.id];
          recentChanges.delete(row.id);
        }, 6500));
      }
      if (isLivePage) for (const submission of next.submissions) {
        const previous = previousResults.get(submission.id);
        if (submission.verdict !== 'AC' || previous?.verdict === 'AC' || (!previous && next.totalSubmissions <= snapshot.totalSubmissions)) continue;
        const key = submission.id + ':' + (submission.judgementId ?? 'AC');
        celebration = [...celebration, { key, submission }].slice(-3);
        const timer = setTimeout(() => {
          celebration = celebration.filter(item => item.key !== key);
          celebrationTimers.delete(timer);
        }, 1750);
        celebrationTimers.add(timer);
      }
    }
    snapshot = next;
  }

  onMount(() => {
    let stopped = false;
    let poll: ReturnType<typeof setTimeout>;
    let animation: ReturnType<typeof setInterval>;
    let autoSubmit: ReturnType<typeof setInterval>;
    const controller = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => { reducedMotion = motion.matches; };
    const syncPath = () => { path = location.pathname.replace(/\/+$/, '') || '/'; };
    syncMotion();
    motion.addEventListener('change', syncMotion);
    addEventListener('popstate', syncPath);
    const ticker = setInterval(() => { now = Date.now(); }, 1000);

    async function update() {
      try {
        const response = await fetch('/api/live', { signal: controller.signal, cache: 'no-store' });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || '資料同步失敗。');
        if (stopped) return;
        error = '';
        if (payload.mode === 'demo') {
          mode = 'demo';
          demo = createDemo();
          apply(demo.read());
          animation = setInterval(() => { if (demo) apply(demo.tick()); }, 850);
          autoSubmit = setInterval(() => { if (demo) apply(demo.add()); }, 14500);
          return;
        }
        if (payload.mode !== 'live' || !payload.data) throw new Error('服務回傳的資料格式不符。');
        mode = 'live';
        apply(payload.data);
      } catch (failure) {
        if (stopped) return;
        error = failure instanceof Error ? failure.message : '資料同步失敗。';
      }
      if (!stopped) poll = setTimeout(update, 2500);
    }
    void update();
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(poll);
      clearInterval(ticker);
      clearInterval(animation);
      clearInterval(autoSubmit);
      recentChanges.forEach(timer => clearTimeout(timer));
      celebrationTimers.forEach(timer => clearTimeout(timer));
      motion.removeEventListener('change', syncMotion);
      removeEventListener('popstate', syncPath);
    };
  });
</script>

<svelte:head>
  <title>Scoreline · {route?.title ?? '找不到頁面'}</title>
</svelte:head>

<header {...ui.header}>
  <div {...ui.headerFrame}>
    <a {...ui.brand} href="/" onclick={(event) => navigate(event, '/')} aria-label="Scoreline 首頁">
      <span {...ui.brandMark}><Icon name="crest" size={24} /></span>
      Scoreline
    </a>
    <nav {...ui.nav} aria-label="主選單">
      {#each routes as item (item.href)}
        <a {...ui.navLink(path === item.href)}
          href={item.href} aria-current={path === item.href ? 'page' : undefined}
          onclick={(event) => navigate(event, item.href)}>
          <Icon name={item.icon} size={17} />{item.title}
        </a>
      {/each}
    </nav>
    <div {...ui.connection(mode !== 'loading' && !error, Boolean(error))}>
      <span {...ui.dot} aria-hidden="true"></span>{error ? '連線異常' : mode === 'demo' ? '示範模式' : mode === 'live' ? 'DOMjudge 已連線' : '連線中'}
    </div>
  </div>
</header>

<main {...ui.main}>
  {#if isLivePage}
    <section {...ui.hero} aria-labelledby="page-title">
      <Sigil />
      <div {...ui.heroContent}>
        <div {...ui.eyebrow}><Icon name="spark" size={14} /> LIVE JUDGING</div>
        <h1 id="page-title" {...ui.heroHeading}>即時評測</h1>
        <p {...ui.heroName}>{snapshot?.contest.name ?? 'DOMjudge 競賽監控'}</p>
      </div>
      <ContestClock contest={snapshot?.contest} {elapsed} {remaining} />
    </section>

    {#if error}
      <div {...ui.error} role="status"><Icon name="alert" />{error} {snapshot ? '目前顯示上次同步的資料。' : '稍後會自動重試。'}</div>
    {/if}

    <section {...ui.stats} aria-label="競賽概況">
      {#each stats as stat (stat.label)}
        <div {...ui.stat}>
          <span {...ui.statIcon(stat.tone)}><span {...ui.iconSize}><Icon name={stat.icon} size="100%" /></span></span>
          <div><div {...ui.statLabel}>{stat.label}</div><strong {...ui.statValue}>{stat.value}</strong></div>
        </div>
      {/each}
    </section>

    <div {...ui.columns}>
      <section {...ui.panel} aria-labelledby="submission-title">
        <div {...ui.panelHeader}>
          <div {...ui.sectionIcon}><Icon name="pulse" /></div>
          <div {...ui.panelTitle}>
            <h2 {...ui.sectionTitle} id="submission-title">提交動態</h2>
            <p {...ui.sectionSub}>{mode === 'demo' ? '模擬評測資料' : '最近提交與評測中的紀錄'}</p>
          </div>
          {#if mode === 'demo'}
            <button {...ui.button} type="button" onclick={() => { if (demo) apply(demo.add()); }}>
              <Icon name="plus" size={16} />模擬提交
            </button>
          {/if}
        </div>
        <div {...ui.filters} aria-label="篩選提交">
          {#each filters as option (option.key)}
            <button {...ui.tab(filter === option.key)} type="button" aria-pressed={filter === option.key}
              onclick={() => { filter = option.key; }}>{option.title}</button>
          {/each}
        </div>

        <div {...ui.feedRows}>
          {#each results as entry (entry.id)}
            {@const pending = !entry.verdict}
            {@const completed = entry.completed ?? 0}
            {@const total = entry.total ?? 0}
            {@const known = entry.completed !== null && total > 0}
            <article {...ui.entry} data-order={entry.sortOrder}>
              <div {...ui.problemTone(entry.sortOrder)} aria-label={'題目 ' + entry.problem}>{entry.problem}</div>
              <div>
                <div {...ui.entryTeam}>
                  <h3 {...ui.teamTitle}>{entry.team}</h3>
                  <span {...ui.chip(entry.sortOrder)} data-order={entry.sortOrder}>Order {entry.sortOrder}</span>
                  {#if entry.hidden}<span {...ui.hidden()}>未公開</span>{/if}
                </div>
                <p {...ui.entryMeta}><span>#{entry.id}</span><span aria-hidden="true">·</span><span>{entry.language}</span><span aria-hidden="true">·</span><span>{entry.time}</span></p>
              </div>
              {#if entry.verdict}
                <div {...ui.marker(entry.verdict === 'AC' ? 'accepted' : 'rejected')} title={entry.verdictName ?? verdictLabels[entry.verdict] ?? entry.verdict}>
                  <Icon name={entry.verdict === 'AC' ? 'check' : 'close'} size={15} />
                  <span>{entry.verdict}</span><span {...ui.verdictText}>{verdictLabels[entry.verdict] ?? entry.verdictName ?? '評測完成'}</span>
                </div>
              {:else}
                <span {...ui.marker('pending')}><span {...ui.dot} aria-hidden="true"></span>{entry.judgementId ? '評測中' : '等待評測'}</span>
                <div {...ui.progressArea}>
                  <div {...ui.progressTrack} role="progressbar" aria-label={entry.team + ' 的評測進度'}
                    aria-valuemin={known ? 0 : undefined} aria-valuemax={known ? total : undefined}
                    aria-valuenow={known ? Math.min(completed, total) : undefined}>
                    <span {...ui.fill(known ? (Math.min(completed, total) / total) * 100 + '%' : '35%', !known)} aria-hidden="true"></span>
                  </div>
                  {#if known}<span>{Math.min(completed, total)} / {total}</span>
                  {:else if completed > 0}<span>已完成 {completed} 筆測資</span>{/if}
                </div>
              {/if}
            </article>
          {:else}
            <div {...ui.empty}><Icon name="send" size={24} /><p {...ui.emptyText}>{snapshot ? '這個篩選條件目前沒有提交' : error ? '等待 DOMjudge 資料' : '正在同步提交資料'}</p></div>
          {/each}
        </div>
      </section>

      <section {...ui.panel} aria-labelledby="ranking-title">
        <div {...ui.panelHeader}>
          <div {...ui.rankIcon}><Icon name="trophy" /></div>
          <div {...ui.panelTitle}>
            <h2 {...ui.sectionTitle} id="ranking-title">隊伍排名</h2>
            <p {...ui.sectionSub}>{mode === 'demo' ? '模擬排名' : 'DOMjudge 官方排名'}</p>
          </div>
        </div>
        {#if snapshot?.rankings.length}
          <div {...ui.tableWrap}>
            <table {...ui.table}>
              <thead {...ui.tableHead}>
                <tr>
                  <th scope="col" {...ui.columnHeading('rank')}>名次</th>
                  <th scope="col" {...ui.columnHeading('team')}>隊伍</th>
                  <th scope="col" {...ui.columnHeading('solved')}>解題</th>
                  <th scope="col" {...ui.columnHeading('penalty')}>罰時</th>
                </tr>
              </thead>
              <tbody>
                {#each snapshot.rankings as row (row.id)}
                  {@const raised = moves[row.id] > 0}
                  <tr animate:flip={{ duration: reducedMotion ? 0 : 500 }} data-order={row.sortOrder}>
                    <td {...ui.cell('rank', raised)}><span {...ui.rankNumber(row.rank === 1)}>{row.rank}</span></td>
                    <th scope="row" {...ui.cell('team', raised)}>
                      <span {...ui.teamName}>{row.name}</span>
                      <span {...ui.chip(row.sortOrder, true)} data-order={row.sortOrder}>Order {row.sortOrder}</span>
                      {#if row.hidden}<span {...ui.hidden(true)}>未公開</span>{/if}
                      {#if moves[row.id]}
                        <span {...ui.change(moves[row.id] < 0)}
                          aria-label={(moves[row.id] > 0 ? '上升 ' : '下降 ') + Math.abs(moves[row.id]) + ' 名'}>
                          <Icon name={moves[row.id] > 0 ? 'up' : 'down'} size={13} />{Math.abs(moves[row.id])}
                        </span>
                      {/if}
                    </th>
                    <td {...ui.cell('solved', raised)}>{row.solved}</td>
                    <td {...ui.cell('penalty', raised)}>{row.penalty !== null ? number.format(row.penalty) : row.runtime != null ? number.format(row.runtime) + ' s' : '—'}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <div {...ui.empty}><Icon name="trophy" size={24} /><p {...ui.emptyText}>{snapshot ? '目前沒有隊伍排名' : error ? '等待 DOMjudge 資料' : '正在同步排名'}</p></div>
        {/if}
      </section>
    </div>
    <div {...ui.celebrations} aria-live="polite">
      {#each celebration as item (item.key)}
        <div {...ui.celebration} in:fly={{ y: reducedMotion ? 0 : 56, duration: reducedMotion ? 0 : 360 }}
          out:fly={{ y: reducedMotion ? 0 : -150, duration: reducedMotion ? 0 : 580 }}>
          <div {...ui.clockIcon}><Icon name="up" size={23} /></div>
          <div><strong {...ui.celebrationName}>{item.submission.team}</strong><div {...ui.celebrationDesc}>題目 {item.submission.problem} · <span {...ui.chip(item.submission.sortOrder)} data-order={item.submission.sortOrder}>Order {item.submission.sortOrder}</span></div></div>
          <span {...ui.celebrationVerdict}>AC</span>
        </div>
      {/each}
    </div>
  {:else if path === '/scoreboard'}
    <Scoreboard {snapshot} {elapsed} {remaining} {error} {moves} {reducedMotion} />
  {:else if path === '/resolver'}
    <Resolver contest={snapshot?.contest} {elapsed} {remaining} {reducedMotion} />
  {:else}
    <section {...ui.placeholder}>
      <div {...ui.sectionIcon}><Icon name={route?.icon ?? 'alert'} size={24} /></div>
      <h1 {...ui.placeholderHeading}>{route?.title ?? '找不到頁面'}</h1>
      {#if route}<p {...ui.placeholderText}>功能準備中</p>{/if}
      <a {...ui.button} href="/" onclick={(event) => navigate(event, '/')}>返回即時評測</a>
    </section>
  {/if}

  <footer {...ui.footer}><span>Scoreline</span><span>DOMjudge Contest API</span></footer>
</main>
