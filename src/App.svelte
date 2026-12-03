<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import LiveDashboard from './LiveDashboard.svelte';
  import ResolverGate from './ResolverGate.svelte';
  import { connectContestFeed, type FeedMode } from './contestFeed';
  import type { Snapshot } from './model';
  import { ui } from './styles';

  const routes = [
    { href: '/', title: '競賽看板', icon: 'pulse' },
    { href: '/resolver', title: '開榜', icon: 'lock' },
  ];
  const dashboardTitle = '即時狀態與記分板';

  const connectionLabels: Record<FeedMode, string> = {
    loading: '連線中',
    demo: '示範模式',
    live: 'DOMjudge 已連線',
  };

  let path = $state(readPath());
  let mode = $state<FeedMode>('loading');
  let snapshot = $state.raw<Snapshot | null>(null);
  let error = $state('');
  let reducedMotion = $state(false);
  let feed: ReturnType<typeof connectContestFeed> | undefined;

  const pageTitle = $derived(path === '/' ? dashboardTitle : routes.find(route => route.href === path)?.title ?? '找不到頁面');

  function readPath() {
    const pathname = location.pathname.replace(/\/+$/, '') || '/';
    return pathname === '/scoreboard' ? '/' : pathname;
  }

  function syncPath() {
    path = readPath();
    if (path === '/' && location.pathname !== '/') {
      history.replaceState(history.state, '', '/' + location.search + location.hash);
    }
  }

  function navigate(event: MouseEvent, href: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (href === path && !location.hash) return;
    history.pushState({}, '', href);
    syncPath();
    window.scrollTo(0, 0);
  }

  function addDemoSubmission() {
    feed?.addDemoSubmission();
  }

  function toggleDemoFreeze() {
    feed?.toggleDemoFreeze();
  }

  onMount(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => { reducedMotion = motion.matches; };
    syncMotion();
    syncPath();
    motion.addEventListener('change', syncMotion);
    window.addEventListener('popstate', syncPath);

    feed = connectContestFeed({
      onSnapshot(next, source) {
        snapshot = next;
        mode = source;
        error = '';
      },
      onError(message) {
        error = message;
      },
    });

    return () => {
      feed?.disconnect();
      motion.removeEventListener('change', syncMotion);
      window.removeEventListener('popstate', syncPath);
    };
  });
</script>

<svelte:head>
  <title>Scoreline · {pageTitle}</title>
</svelte:head>

<header {...ui.header}>
  <div {...ui.headerFrame}>
    <a {...ui.brand} href="/" onclick={(event) => navigate(event, '/')} aria-label="Scoreline 首頁">
      <span {...ui.brandMark}><Icon name="rank" size={18} /></span>
      Scoreline
    </a>
    <nav {...ui.nav} aria-label="主選單">
      {#each routes as route (route.href)}
        <a {...ui.navLink(path === route.href)}
          href={route.href} aria-current={path === route.href ? 'page' : undefined}
          onclick={(event) => navigate(event, route.href)}>
          <Icon name={route.icon} size={17} />{route.title}
        </a>
      {/each}
    </nav>
    <div {...ui.connection(mode !== 'loading' && !error, Boolean(error))}>
      <span {...ui.dot} aria-hidden="true"></span>{error ? '連線異常' : connectionLabels[mode]}
    </div>
  </div>
</header>

<main {...ui.main}>
  {#if path === '/'}
    <LiveDashboard title={dashboardTitle} {snapshot} {error} {reducedMotion}
      addDemoSubmission={mode === 'demo' ? addDemoSubmission : undefined}
      toggleDemoFreeze={mode === 'demo' ? toggleDemoFreeze : undefined} />
  {:else if path === '/resolver'}
    <ResolverGate contest={snapshot?.contest} {reducedMotion} />
  {:else}
    <section {...ui.placeholder}>
      <div {...ui.sectionIcon}><Icon name="alert" size={24} /></div>
      <h1 {...ui.placeholderHeading}>找不到頁面</h1>
      <a {...ui.button} href="/" onclick={(event) => navigate(event, '/')}>返回競賽看板</a>
    </section>
  {/if}

  <footer {...ui.footer}><span>Scoreline</span><span>DOMjudge Contest API</span></footer>
</main>
