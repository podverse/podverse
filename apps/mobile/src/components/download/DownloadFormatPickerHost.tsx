import { useSyncExternalStore } from 'react';

import { downloadFormatPickerStore } from '../../downloads/downloadFormatPickerStore';
import { DownloadFormatPickerDialog } from './DownloadFormatPickerDialog';

const subscribe = (onStoreChange: () => void): (() => void) =>
  downloadFormatPickerStore.subscribe(onStoreChange);

const getSnapshot = () => downloadFormatPickerStore.get();

/** App-level host so every Download tap can open the same format dialog. */
export function DownloadFormatPickerHost() {
  const request = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (request === null) {
    return null;
  }
  return (
    <DownloadFormatPickerDialog
      channelNoun={request.channelNoun}
      formats={request.formats}
      onCancel={() => {
        request.onCancel();
        downloadFormatPickerStore.close();
      }}
      onConfirm={(format, remember) => {
        request.onConfirm(format, remember);
        downloadFormatPickerStore.close();
      }}
      testID="download-format-picker"
      visible
    />
  );
}
