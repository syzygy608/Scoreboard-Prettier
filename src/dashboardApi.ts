interface DashboardPayload<T> {
  mode?: 'demo' | 'live';
  data?: T;
  error?: string;
}

export async function fetchDashboard<T>(path: string, signal: AbortSignal, errorMessage: string, options: RequestInit = {}) {
  const response = await fetch(path, { ...options, signal, cache: 'no-store' });
  const payload: DashboardPayload<T> = await response.json();
  if (!response.ok) throw new Error(payload?.error || errorMessage);
  return payload;
}
