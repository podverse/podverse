import { useSyncExternalStore } from 'react';

let directoryFilterError = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function setDirectoryFilterError(next: boolean): void {
  if (directoryFilterError === next) {
    return;
  }
  directoryFilterError = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return directoryFilterError;
}

export function useDirectoryFilterError(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
