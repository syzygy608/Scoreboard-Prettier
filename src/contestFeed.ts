import { fetchDashboard } from './dashboardApi';
import { createDemo } from './demo';
import type { Snapshot } from './model';

const pollDelayMs = 2500;
const demoTickMs = 850;
const demoSubmissionMs = 14500;

export type FeedMode = 'loading' | 'demo' | 'live';

interface FeedListeners {
  onSnapshot: (snapshot: Snapshot, mode: Exclude<FeedMode, 'loading'>) => void;
  onError: (message: string) => void;
}

export function connectContestFeed({ onSnapshot, onError }: FeedListeners) {
  const controller = new AbortController();
  const { signal } = controller;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  let demoTickTimer: ReturnType<typeof setInterval> | undefined;
  let demoSubmissionTimer: ReturnType<typeof setInterval> | undefined;
  let demo: ReturnType<typeof createDemo> | undefined;

  function addDemoSubmission() {
    if (demo) onSnapshot(demo.add(), 'demo');
  }

  function toggleDemoFreeze() {
    if (demo) onSnapshot(demo.toggleFreeze(), 'demo');
  }

  function startDemo() {
    const simulation = createDemo();
    demo = simulation;
    onSnapshot(simulation.read(), 'demo');
    demoTickTimer = setInterval(() => onSnapshot(simulation.tick(), 'demo'), demoTickMs);
    demoSubmissionTimer = setInterval(addDemoSubmission, demoSubmissionMs);
  }

  async function poll() {
    try {
      const payload = await fetchDashboard<Snapshot>('/api/live', signal, '資料同步失敗。');
      if (signal.aborted) return;

      if (payload?.mode === 'demo') {
        startDemo();
        return;
      }

      if (payload?.mode !== 'live' || !payload.data) {
        throw new Error('服務回傳的資料格式不符。');
      }

      onSnapshot(payload.data, 'live');
    } catch (error) {
      if (signal.aborted) return;
      onError(error instanceof Error ? error.message : '資料同步失敗。');
    }

    pollTimer = setTimeout(poll, pollDelayMs);
  }

  void poll();

  return {
    addDemoSubmission,
    toggleDemoFreeze,
    disconnect() {
      controller.abort();
      clearTimeout(pollTimer);
      clearInterval(demoTickTimer);
      clearInterval(demoSubmissionTimer);
      demo = undefined;
    },
  };
}
