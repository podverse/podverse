import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { downloadFormatPickerStore } from '../../downloads/downloadFormatPickerStore';
import { bindTranslate } from '../../i18n/bindTranslate';
import { buildEnclosureLabel } from '../../lib/item/enclosureLabel';
import { DownloadFormatPickerDialog } from './DownloadFormatPickerDialog';

const subscribe = (onStoreChange: () => void): (() => void) =>
  downloadFormatPickerStore.subscribe(onStoreChange);

const getSnapshot = () => downloadFormatPickerStore.get();

/** App-level host so every Download tap can open the same format dialog. */
export function DownloadFormatPickerHost() {
  const { t } = useTranslation();
  const request = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (request === null) {
    return null;
  }
  const options = request.formats.map((format) => ({
    groupKey: format.labeled,
    label: buildEnclosureLabel(format.labeled, bindTranslate(t)),
    uri: format.uri,
    value: format,
  }));
  return (
    <DownloadFormatPickerDialog
      channelNoun={request.channelNoun}
      onCancel={() => {
        request.onCancel();
        downloadFormatPickerStore.close();
      }}
      onConfirm={(format, remember) => {
        request.onConfirm(format, remember);
        downloadFormatPickerStore.close();
      }}
      options={options}
      testID="download-format-picker"
      visible
    />
  );
}
