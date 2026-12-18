type Listener = () => void;

let clipVideoSurfaceActive = false;

const listeners = new Set<Listener>();

const emit = (): void => {
  listeners.forEach((listener) => {
    listener();
  });
};

export const subscribeClipVideoSurface = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getClipVideoSurfaceSnapshot = (): boolean => clipVideoSurfaceActive;

export const isClipVideoSurfaceActive = (): boolean => clipVideoSurfaceActive;

export const setClipVideoSurfaceActive = (active: boolean): void => {
  if (clipVideoSurfaceActive === active) {
    return;
  }
  clipVideoSurfaceActive = active;
  emit();
};
