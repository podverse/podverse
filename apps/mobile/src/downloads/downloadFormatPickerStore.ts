import type { DTOItem } from '@podverse/helpers/dto';

import type { SaveableDownloadFormat } from './downloadFormat';
import type { DownloadFormatChannelNoun } from './downloadFormatChannel';

export type DownloadFormatPickerRequest = {
  channelNoun: DownloadFormatChannelNoun;
  formats: SaveableDownloadFormat[];
  item: DTOItem;
  onCancel: () => void;
  onConfirm: (format: SaveableDownloadFormat, remember: boolean) => void;
};

type Listener = () => void;

let request: DownloadFormatPickerRequest | null = null;
const listeners = new Set<Listener>();

const notify = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

export const downloadFormatPickerStore = {
  close: (): void => {
    request = null;
    notify();
  },
  get: (): DownloadFormatPickerRequest | null => request,
  open: (next: DownloadFormatPickerRequest): void => {
    request = next;
    notify();
  },
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
