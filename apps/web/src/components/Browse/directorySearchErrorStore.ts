import { useSyncExternalStore } from 'react';

let directorySearchError = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function setDirectorySearchError(next: boolean): void {
  if (directorySearchError === next) {
    return;
  }
  directorySearchError = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return directorySearchError;
}

export function useDirectorySearchError(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
