import type { CSSProperties } from 'react';

import { LoadingSpinner as OrgLoadingSpinner } from '@podverse/org-react-web';

const ORG_SPINNER_SIZE = {
  inline: 'inline',
  small: 'sm',
  medium: 'md',
  large: 'lg',
} as const;

export type LoadingSpinnerSize = keyof typeof ORG_SPINNER_SIZE;

export type LoadingSpinnerProps = {
  size?: LoadingSpinnerSize;
  /** When not hidden, sets the accessible name for the spinner. */
  ariaLabel?: string;
  /** When true, the spinner is presentational. */
  decorative?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function LoadingSpinner({
  size = 'medium',
  ariaLabel,
  decorative,
  className,
  style,
}: LoadingSpinnerProps) {
  const omitName = decorative === true || ariaLabel === undefined || ariaLabel === '';
  const spinner = (
    <OrgLoadingSpinner
      ariaLabel={omitName ? undefined : ariaLabel}
      className={className}
      size={ORG_SPINNER_SIZE[size]}
    />
  );

  if (style === undefined) {
    return spinner;
  }

  return <span style={style}>{spinner}</span>;
}
