<script lang="ts">
  import { onDestroy } from 'svelte';
  import ContestHeader from './ContestHeader.svelte';
  import Resolver from './Resolver.svelte';
  import { fetchDashboard } from './dashboardApi';
  import type { Contest } from './model';
  import { resolverUI as screen } from './resolverStyles';
  import { ui } from './styles';

  let { contest, reducedMotion }: { contest?: Contest; reducedMotion: boolean } = $props();

  let pin = $state('');
  let verifiedPin = $state<string | null>(null);
  let loading = $state(false);
  let message = $state('');
  let request: AbortController | undefined;

  async function unlock(event: SubmitEvent) {
    event.preventDefault();
    const supplied = pin.trim();
    if (!supplied || loading) return;

    const controller = new AbortController();
    request = controller;
    loading = true;
    message = '';
    try {
      const payload = await fetchDashboard<{ authorized: boolean }>(
        '/api/resolver', controller.signal, '無法驗證開榜 PIN。',
        { method: 'POST', headers: { 'x-resolver-pin': supplied } },
      );
      if (controller.signal.aborted) return;
      if (!payload?.data?.authorized) throw new Error('開榜服務回傳的資料格式不符。');
      verifiedPin = supplied;
      pin = '';
    } catch (error) {
      if (!controller.signal.aborted) message = error instanceof Error ? error.message : '無法驗證開榜 PIN。';
    } finally {
      if (!controller.signal.aborted) loading = false;
    }
  }

  onDestroy(() => request?.abort());
</script>

{#if verifiedPin !== null}
  <Resolver {contest} {reducedMotion} pin={verifiedPin} />
{:else}
  <ContestHeader title="開榜" {contest} />
  <section {...screen.surface} aria-labelledby="resolver-access-title">
    <form {...screen.unlockForm} onsubmit={unlock}>
      <h2 {...ui.sectionTitle} id="resolver-access-title">輸入開榜 PIN</h2>
      <div {...screen.inline}>
        <input {...screen.pinInput} type="password" aria-label="開榜 PIN" autocomplete="off" bind:value={pin} required />
        <button {...screen.action(true)} type="submit" disabled={loading || !pin.trim()}>
          {loading ? '驗證中…' : '解鎖開榜'}
        </button>
      </div>
      {#if message}<p {...ui.sectionSub} role="status">{message}</p>{/if}
    </form>
  </section>
{/if}
