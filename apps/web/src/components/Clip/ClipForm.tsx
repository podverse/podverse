'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { CLIP_END_PREVIEW_LEAD_SECONDS, hhmmssToSecondsNumber } from '@podverse/helpers';
import {
  Button,
  CallToActionMessage,
  Divider,
  FormDropdown,
  ModalActions,
  StackForm,
  TextInput,
  TextInputHHMMSS,
} from '@podverse/ui';

import { SHARABLE_STATUS } from '../../constants/sharableStatus';
import { useAccount } from '../../contexts/Account';
import { useMediaPlayer } from '../../contexts/MediaPlayer';
import { useMediaPlayerControls } from '../../contexts/MediaPlayerControls';
import { useMediaPlayerCurrentTime } from '../../contexts/MediaPlayerCurrentTime';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import { buildMediaListChipPath } from '../../utils/mediaListChips';
import { MediaHeaderMini } from '../MediaHeaderMini/MediaHeaderMini';
import { ClipEditorPlayer } from './ClipEditorPlayer';
import { ClipFormVideo } from './ClipFormVideo';

import styles from '../../styles/components/Clip/ClipForm.module.scss';

type ClipFormProps = {
  channel: DTOChannel;
  item: DTOItem;
  sharableStatus: string;
  setSharableStatus: (val: string) => void;
  title: string;
  setTitle: (val: string) => void;
  startTimeString: string;
  setStartTimeString: (val: string) => void;
  endTimeString?: string | null;
  setEndTimeString: (val: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isUpdating?: boolean;
  edit_clip_id_text?: string;
};

export const ClipForm: React.FC<ClipFormProps> = ({
  channel,
  item,
  onSubmit,
  sharableStatus,
  setSharableStatus,
  title,
  setTitle,
  startTimeString,
  setStartTimeString,
  endTimeString,
  setEndTimeString,
  onCancel,
  isUpdating,
  edit_clip_id_text,
}) => {
  const { setMPIsPlaying } = useMediaPlayer();
  const { seek, pauseAt } = useMediaPlayerControls();
  const { setMPCurrentTime } = useMediaPlayerCurrentTime();
  const { loggedInAccount } = useAccount();
  const { setModalClip, setModalAuthLogin } = useModals();
  const tFeatures = useTranslations('features');
  const tInstructions = useTranslations('instructions');
  const tAuthentication = useTranslations('authentication');
  const tMisc = useTranslations('misc');
  const router = useRouter();
  const apiRequestService = getApiRequestService();
  const { tryHandleMembershipGateError } = useMembershipGate();

  const sharableStatusDropdownMenuItems = SHARABLE_STATUS.menuItems(tMisc);

  const isValidSubmit = () => {
    return startTimeString?.length > 0;
  };

  const startTimeOnButtonClick = () => {
    const t = hhmmssToSecondsNumber(startTimeString);
    seek(t);
    setMPCurrentTime(t);
    setMPIsPlaying(true);
  };

  const endTimeOnButtonClick = () => {
    if (endTimeString) {
      const endTimeInSeconds = hhmmssToSecondsNumber(endTimeString);
      const seekTime =
        endTimeInSeconds > CLIP_END_PREVIEW_LEAD_SECONDS
          ? endTimeInSeconds - CLIP_END_PREVIEW_LEAD_SECONDS
          : 0;
      seek(seekTime);
      setMPCurrentTime(seekTime);
      pauseAt(endTimeInSeconds);
      setMPIsPlaying(true);
    }
  };

  const handleDelete = async () => {
    if (edit_clip_id_text && window.confirm(tFeatures('clip.delete_clip_confirm'))) {
      try {
        await apiRequestService.reqClipDelete(edit_clip_id_text);
        router.push(buildMediaListChipPath('browse', 'clips'));
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      }
    }
  };

  return (
    <StackForm className={styles.form} onSubmit={onSubmit}>
      {!loggedInAccount && (
        <CallToActionMessage
          message={tInstructions('login_to_create_clips')}
          buttonLabel={tAuthentication('login')}
          onButtonClick={() => {
            setModalClip({ channel: null, item: null });
            setModalAuthLogin({ isOpen: true });
          }}
        />
      )}
      {loggedInAccount && (
        <>
          <ClipFormVideo />
          <MediaHeaderMini channel={channel} item={item} />
          <FormDropdown
            key="sharable_status"
            id="sharable_status"
            eyebrow={tMisc('sharable_status.sharable_status')}
            options={sharableStatusDropdownMenuItems.map(({ value, label }) => ({ value, label }))}
            value={`${sharableStatus}`}
            onChange={setSharableStatus}
          />
          <TextInput
            type="text"
            name="title"
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
            autoFocus
            placeholder={tMisc('optional')}
            eyebrow={tMisc('title')}
          />
          <div className={styles.clipEditorSection}>
            <div className={styles.timeInputs}>
              <TextInputHHMMSS
                value={startTimeString}
                onChange={(val) => setStartTimeString(val)}
                eyebrow={tFeatures('clip.start_time')}
                name="start_time"
                placeholder="00:00"
                aria-label={tFeatures('clip.start_time_aria')}
                onButtonClick={startTimeOnButtonClick}
                buttonAriaLabel={tFeatures('clip.start_time_play_aria')}
              />
              <div className={styles.endTimeColumn}>
                <TextInputHHMMSS
                  flushBottom
                  value={endTimeString || ''}
                  onChange={(val) => setEndTimeString(val)}
                  eyebrow={tFeatures('clip.end_time')}
                  name="end_time"
                  placeholder={tMisc('optional')}
                  aria-label={tFeatures('clip.end_time_aria')}
                  onButtonClick={endTimeOnButtonClick}
                  buttonAriaLabel={tFeatures('clip.end_time_play_aria')}
                />
                {endTimeString ? (
                  <button
                    className={styles.removeEndTime}
                    data-testid="clip-remove-end-time"
                    type="button"
                    onClick={() => {
                      setEndTimeString('');
                    }}
                  >
                    {tFeatures('clip.remove_end_time')}
                  </button>
                ) : null}
              </div>
            </div>
            <ClipEditorPlayer
              startTime={startTimeString ? hhmmssToSecondsNumber(startTimeString) : null}
              endTime={endTimeString ? hhmmssToSecondsNumber(endTimeString) : null}
            />
          </div>
          <ModalActions inline>
            <Button variant="secondary" type="button" onClick={onCancel}>
              {tMisc('cancel')}
            </Button>
            <Button
              variant="primary"
              type="button"
              disabled={!isValidSubmit()}
              onClick={onSubmit}
              isLoading={isUpdating}
            >
              {tMisc('submit')}
            </Button>
          </ModalActions>
          {edit_clip_id_text && (
            <div className={styles.bottomSection}>
              <Divider />
              <div className={styles.bottomSectionButtons}>
                <Button variant="danger" type="button" onClick={handleDelete}>
                  {tFeatures('clip.delete_clip')}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </StackForm>
  );
};
