import { useSyncExternalStore } from 'react';

export type BackendState = 'connecting' | 'live' | 'unreachable';

let state: BackendState = 'connecting';
const listeners = new Set<() => void>();

/** Set by the data layer after each read, so the UI can say whether it is showing live records. */
export function setBackendState(next: BackendState) {
  if (next === state) return;
  state = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useBackendState = () => useSyncExternalStore(subscribe, () => state);
