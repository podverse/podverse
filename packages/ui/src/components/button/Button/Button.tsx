import classNames from 'classnames';
import type { AriaAttributes } from 'react';
import React from 'react';
import { FaChevronDown, FaSpinner } from 'react-icons/fa';

import { Button as OrgButton } from '@podverse/org-react-web';

import { cssClass } from '../../../lib/cssModule';

import styles from './Button.module.scss';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'warning'
  | 'success'
  | 'danger'
  | 'outline'
  | 'link'
  | 'linkInline'
  | 'mini'
  | 'miniSubtle'
  | 'miniSubtleAccent'
  | 'miniSelected'
  | 'miniGlow'
  | 'miniGlowWarning'
  | 'miniGlowDanger'
  | 'unstyled';

/** Which side of the label a button icon sits on. */
export type ButtonIconPosition = 'start' | 'end';

type ButtonProps = {
  block?: boolean;
  children: React.ReactNode;
  onClick?: (
    event: React.MouseEvent<HTMLButtonElement> | React.MouseEvent<HTMLAnchorElement>
  ) => void;
  onKeyDown?: (
    event: React.KeyboardEvent<HTMLButtonElement> | React.KeyboardEvent<HTMLAnchorElement>
  ) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  variant?: ButtonVariant;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-pressed'?: AriaAttributes['aria-pressed'];
  'aria-haspopup'?: AriaAttributes['aria-haspopup'];
  'aria-expanded'?: AriaAttributes['aria-expanded'];
  tabIndex?: number;
  autoFocus?: boolean;
  id?: string;
  name?: string;
  title?: string;
  role?: string;
  isDropdownButton?: boolean;
  isLoading?: boolean;
  /** Glyph rendered beside the label. The slot centers it with the text. */
  icon?: React.ReactNode;
  /** Which side of the label `icon` sits on. Defaults to the start. */
  iconPosition?: ButtonIconPosition;
  description?: string;
  errorMessage?: string;
  /** Renders an `<a>` with the same button chrome (do not wrap `<Button>` in `<a>`). */
  href?: string;
  target?: React.HTMLAttributeAnchorTarget;
  rel?: string;
  testId?: string;
};

type OrgButtonVariant = 'primary' | 'secondary' | 'danger' | 'link';

function isOrgButtonVariant(variant: ButtonVariant): variant is OrgButtonVariant {
  return (
    variant === 'primary' || variant === 'secondary' || variant === 'danger' || variant === 'link'
  );
}

function buttonFace({
  children,
  icon,
  iconPosition,
  isDropdownButton,
  isLoading,
  showSpinner,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  iconPosition: ButtonIconPosition;
  isDropdownButton: boolean;
  isLoading: boolean;
  showSpinner: boolean;
}): React.ReactNode {
  const hasIcon = icon !== undefined && icon !== null;
  const hasGlyph = hasIcon || isDropdownButton;

  return (
    <>
      <span
        className={classNames(styles.buttonContent, {
          [cssClass(styles, 'withIcon')]: hasGlyph,
          [cssClass(styles, 'invisible')]: showSpinner && isLoading,
        })}
      >
        {hasIcon && iconPosition === 'start' ? (
          <span className={styles.buttonIcon} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {hasGlyph ? <span className={styles.buttonLabel}>{children}</span> : children}
        {hasIcon && iconPosition === 'end' ? (
          <span className={styles.buttonIcon} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {isDropdownButton ? (
          <span className={styles.buttonIcon} aria-hidden="true">
            <FaChevronDown />
          </span>
        ) : null}
      </span>
      {showSpinner && isLoading ? (
        <span className={styles.spinnerWrapper}>
          <FaSpinner className={styles.spinner} />
        </span>
      ) : null}
    </>
  );
}

function assignForwardedRef(
  ref: React.ForwardedRef<HTMLButtonElement | HTMLAnchorElement>,
  node: HTMLButtonElement | HTMLAnchorElement | null
): void {
  if (typeof ref === 'function') {
    ref(node);
    return;
  }
  if (ref !== null) {
    ref.current = node;
  }
}

function withButtonNotes(
  control: React.ReactNode,
  description: string | undefined,
  errorMessage: string | undefined
): React.ReactNode {
  if (description || errorMessage) {
    return (
      <div className={styles.buttonWrapper}>
        {description && <p className={styles.buttonDescription}>{description}</p>}
        {control}
        {errorMessage && <p className={styles.buttonError}>{errorMessage}</p>}
      </div>
    );
  }

  return control;
}

export const Button = React.forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(
  (
    {
      block = false,
      children,
      onClick,
      onKeyDown,
      type = 'button',
      disabled = false,
      className,
      style,
      variant = 'primary',
      'aria-label': ariaLabel,
      'aria-describedby': ariaDescribedBy,
      'aria-pressed': ariaPressed,
      'aria-haspopup': ariaHasPopup,
      'aria-expanded': ariaExpanded,
      tabIndex,
      autoFocus,
      id,
      name,
      title,
      role = 'button',
      isDropdownButton = false,
      isLoading = false,
      icon,
      iconPosition = 'start',
      description,
      errorMessage,
      href,
      target,
      rel,
      testId,
      ...rest
    },
    ref
  ) => {
    const sharedClassName = classNames(
      styles.button,
      cssClass(styles, variant),
      { [cssClass(styles, 'disabled')]: disabled || isLoading },
      { [cssClass(styles, 'block')]: block },
      className
    );

    const inactive = disabled || isLoading;
    const asLink = href !== undefined && href !== '';

    // Shared variants render the org button. An href still renders an anchor in this file.
    if (!asLink && isOrgButtonVariant(variant)) {
      const control = (
        <OrgButton
          aria-describedby={ariaDescribedBy}
          aria-expanded={ariaExpanded}
          aria-haspopup={ariaHasPopup}
          aria-label={ariaLabel}
          aria-pressed={ariaPressed}
          autoFocus={autoFocus}
          className={classNames(
            block ? cssClass(styles, 'block') : undefined,
            variant === 'link' ? cssClass(styles, 'orgLink') : undefined,
            className
          )}
          disabled={disabled}
          id={id}
          loading={isLoading}
          name={name}
          onClick={onClick}
          onKeyDown={onKeyDown}
          role={role}
          style={style}
          tabIndex={tabIndex}
          title={title}
          data-testid={testId}
          type={type}
          variant={variant}
        >
          {buttonFace({
            children,
            icon,
            iconPosition,
            isDropdownButton,
            isLoading,
            showSpinner: false,
          })}
        </OrgButton>
      );

      return withButtonNotes(control, description, errorMessage);
    }

    const inner = buttonFace({
      children,
      icon,
      iconPosition,
      isDropdownButton,
      isLoading,
      showSpinner: true,
    });

    const linkElement = asLink ? (
      <a
        {...rest}
        ref={(node) => {
          assignForwardedRef(ref, node);
        }}
        href={inactive ? undefined : href}
        target={target}
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        className={sharedClassName}
        style={style}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-pressed={ariaPressed}
        aria-haspopup={ariaHasPopup}
        aria-expanded={ariaExpanded}
        aria-disabled={inactive || undefined}
        aria-busy={isLoading || undefined}
        tabIndex={inactive ? -1 : tabIndex}
        autoFocus={autoFocus}
        data-testid={testId}
        id={id}
        title={title}
        onClick={(event) => {
          if (inactive) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
        onKeyDown={onKeyDown}
      >
        {inner}
      </a>
    ) : null;

    const buttonElement = !asLink ? (
      <button
        ref={(node) => {
          assignForwardedRef(ref, node);
        }}
        type={type}
        onClick={onClick}
        onKeyDown={onKeyDown}
        disabled={inactive}
        className={sharedClassName}
        style={style}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-pressed={ariaPressed}
        aria-haspopup={ariaHasPopup}
        aria-expanded={ariaExpanded}
        tabIndex={tabIndex}
        autoFocus={autoFocus}
        id={id}
        name={name}
        title={title}
        role={role}
        {...rest}
        data-testid={testId}
      >
        {inner}
      </button>
    ) : null;

    return withButtonNotes(asLink ? linkElement : buttonElement, description, errorMessage);
  }
);

Button.displayName = 'Button';
