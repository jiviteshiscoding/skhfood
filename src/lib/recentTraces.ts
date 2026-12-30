const KEY = 'farmtracer_recent_traces';

export function recentTraces(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function rememberTrace(batchId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([batchId, ...recentTraces().filter((id) => id !== batchId)].slice(0, 6)));
  } catch {
    // Private mode: no history.
  }
}
