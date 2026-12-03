'use client';

import { Image } from '@podverse/ui';

import styles from '../../styles/components/Person/PersonPortrait.module.scss';

type PersonPortraitProps = {
  alt: string;
  size: number;
  url: string | null;
};

/** Square person portrait. The picture keeps its aspect ratio, with no stroke. */
export function PersonPortrait({ alt, size, url }: PersonPortraitProps) {
  return (
    <div className={styles.slot} style={{ height: size, width: size }}>
      <Image
        alt={alt}
        candidates={url === null || url === '' ? [] : [url]}
        className={styles.frame}
        fill
        height={size}
        width={size}
      />
    </div>
  );
}
