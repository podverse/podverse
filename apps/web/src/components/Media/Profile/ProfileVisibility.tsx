'use client';

import { useTranslations } from 'next-intl';
import type { IconType } from 'react-icons';
import { FaGlobe, FaLink, FaLock } from 'react-icons/fa6';

import { SharableStatusEnum } from '@podverse/helpers';

import styles from '../../../styles/components/Media/Profile/ProfileVisibility.module.scss';

type ProfileVisibilityProps = {
  className?: string;
  sharableStatusId?: number;
};

type VisibilityLabelKey = 'private' | 'public' | 'unlisted';

type VisibilityPresentation = {
  Icon: IconType;
  labelKey: VisibilityLabelKey;
};

function visibilityPresentation(
  sharableStatusId: number | undefined
): VisibilityPresentation | null {
  switch (sharableStatusId) {
    case SharableStatusEnum.Public:
      return { Icon: FaGlobe, labelKey: 'public' };
    case SharableStatusEnum.Unlisted:
      return { Icon: FaLink, labelKey: 'unlisted' };
    case SharableStatusEnum.Private:
      return { Icon: FaLock, labelKey: 'private' };
    default:
      return null;
  }
}

function visibilityLabel(
  tMisc: ReturnType<typeof useTranslations>,
  labelKey: VisibilityLabelKey
): string {
  switch (labelKey) {
    case 'public':
      return tMisc('sharable_status.public');
    case 'unlisted':
      return tMisc('sharable_status.unlisted');
    case 'private':
      return tMisc('sharable_status.private');
  }
}

/**
 * Public, Unlisted, or Private under a profile name. The icon restates the word.
 * A missing or unknown status renders nothing.
 */
export function ProfileVisibility({ className, sharableStatusId }: ProfileVisibilityProps) {
  const tMisc = useTranslations('misc');
  const presentation = visibilityPresentation(sharableStatusId);

  if (presentation === null) {
    return null;
  }

  const { Icon, labelKey } = presentation;
  const label = visibilityLabel(tMisc, labelKey);

  return (
    <p
      className={className ? `${styles.visibility} ${className}` : styles.visibility}
      data-testid="profile-visibility"
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </p>
  );
}
