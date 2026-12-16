'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { formatHHMMSS, hhmmssToSecondsNumeric, SharableStatusEnum } from '@podverse/helpers';
import { Modal } from '@podverse/ui';

import { useMediaPlayerCurrentTime } from '../../contexts/MediaPlayerCurrentTime';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import { ClipForm } from '../Clip/ClipForm';

export const ModalClip: React.FC = () => {
  const tFeatures = useTranslations('features');
  const tMisc = useTranslations('misc');
  const header = tFeatures('clip.create_clip');
  const { modalClip, setModalClip, setModalClipCreated } = useModals();
  const { mpCurrentTime } = useMediaPlayerCurrentTime();
  const { blockUnlessFeature, tryHandleMembershipGateError } = useMembershipGate();

  const [sharableStatus, setSharableStatus] = React.useState<string>(
    `${SharableStatusEnum.Private}`
  );
  const [title, setTitle] = React.useState<string>('');
  const [startTimeString, setStartTimeString] = React.useState<string>(() => {
    const seconds =
      Number.isFinite(mpCurrentTime) && mpCurrentTime >= 0 ? Math.floor(mpCurrentTime) : 0;
    return formatHHMMSS(seconds);
  });
  const [endTimeString, setEndTimeString] = React.useState<string>('');
  const [isUpdating, setIsUpdating] = React.useState<boolean>(false);

  if (!modalClip.channel || !modalClip.item) {
    return null;
  }

  const clearModalClip = () => {
    setModalClip({
      channel: null,
      item: null,
    });
    setTitle('');
    setStartTimeString('');
    setEndTimeString('');
    setIsUpdating(false);
  };

  const onSubmit = async () => {
    if (modalClip.item?.id_text) {
      if (blockUnlessFeature('clip_authoring')) {
        return;
      }

      setIsUpdating(true);

      const finalTitle = title?.trim();
      const finalSharableStatusId = parseInt(sharableStatus, 10);
      const finalStartTime = hhmmssToSecondsNumeric(startTimeString);
      const finalEndTime = endTimeString ? hhmmssToSecondsNumeric(endTimeString) : null;

      try {
        const clip = await getApiRequestService().reqClipCreate({
          item_id_text: modalClip.item.id_text,
          sharable_status_id: finalSharableStatusId,
          title: finalTitle.length > 0 ? finalTitle : null,
          start_time: finalStartTime,
          end_time: finalEndTime,
        });
        clearModalClip();
        setModalClipCreated({ clip });
      } catch (error) {
        setIsUpdating(false);
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      }
    }
  };

  return (
    <Modal
      isOpen={!!modalClip.item}
      onClose={clearModalClip}
      closeButtonAriaLabel={tMisc('close_modal')}
      header={header}
      ariaLabel={header}
    >
      <ClipForm
        channel={modalClip.channel}
        item={modalClip.item}
        sharableStatus={sharableStatus}
        setSharableStatus={setSharableStatus}
        title={title}
        setTitle={setTitle}
        startTimeString={startTimeString}
        setStartTimeString={setStartTimeString}
        endTimeString={endTimeString}
        setEndTimeString={setEndTimeString}
        onSubmit={onSubmit}
        onCancel={clearModalClip}
        isUpdating={isUpdating}
      />
    </Modal>
  );
};
