'use client';

import type { CSSProperties } from 'react';
import { useEffect } from 'react';

import styles from '../../styles/components/Boost/BoostFireworks.module.scss';

const BURST_MS = 1100;
const PARTICLE_COUNT = 14;
const PALETTE = [
  'var(--button-success-bg)',
  'var(--text-color-warning)',
  'var(--text-color-link)',
  'var(--text-color-danger)',
];

type BoostFireworksProps = {
  onFinished: () => void;
};

/** Short burst over the boost form. It unmounts itself when the travel finishes. */
export const BoostFireworks = ({ onFinished }: BoostFireworksProps) => {
  useEffect(() => {
    const timer = window.setTimeout(onFinished, BURST_MS + 80);
    return () => {
      window.clearTimeout(timer);
    };
  }, [onFinished]);

  return (
    <div className={styles.burst} aria-hidden="true">
      {Array.from({ length: PARTICLE_COUNT }, (_, index) => {
        const angle = (Math.PI * 2 * index) / PARTICLE_COUNT;
        const distance = 72 + (index % 3) * 18;
        const particleStyle: CSSProperties & { '--dx': string; '--dy': string } = {
          animationDelay: `${(index % 4) * 40}ms`,
          backgroundColor: PALETTE[index % PALETTE.length],
          '--dx': `${Math.cos(angle) * distance}px`,
          '--dy': `${Math.sin(angle) * distance - 24}px`,
        };
        return <span className={styles.particle} key={index} style={particleStyle} />;
      })}
    </div>
  );
};
