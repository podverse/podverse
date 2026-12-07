import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LoadingSpinner } from './LoadingSpinner';

function spinnerClassName(container: HTMLElement): string {
  const spinner = container.querySelector('span');
  if (spinner === null) {
    throw new Error('Expected a spinner element.');
  }
  return spinner.className;
}

afterEach(() => {
  cleanup();
});

describe('LoadingSpinner', () => {
  it('defaults to a status spinner without an svg glyph', () => {
    const { container } = render(<LoadingSpinner ariaLabel="Loading" />);
    const spinner = container.querySelector('span');
    expect(spinner?.getAttribute('role')).toBe('status');
    expect(spinner?.getAttribute('aria-label')).toBe('Loading');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('uses a different size class for small and large', () => {
    const { container: small } = render(<LoadingSpinner ariaLabel="x" size="small" />);
    const smallClass = spinnerClassName(small);
    cleanup();
    const { container: medium } = render(<LoadingSpinner ariaLabel="x" size="medium" />);
    const mediumClass = spinnerClassName(medium);
    cleanup();
    const { container: large } = render(<LoadingSpinner ariaLabel="x" size="large" />);
    expect(smallClass).not.toBe(mediumClass);
    expect(spinnerClassName(large)).not.toBe(mediumClass);
    expect(spinnerClassName(large)).not.toBe(smallClass);
  });

  it('applies ariaLabel for assistive tech when not hidden', () => {
    render(<LoadingSpinner ariaLabel="Please wait" size="medium" />);
    expect(screen.getByLabelText('Please wait')).toBeTruthy();
  });

  it('uses aria-hidden when decorative is true', () => {
    const { container } = render(<LoadingSpinner ariaLabel="ignored" decorative size="medium" />);
    const spinner = container.querySelector('span');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
    expect(spinner?.hasAttribute('aria-label')).toBe(false);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('uses aria-hidden for inline when no ariaLabel is provided', () => {
    const { container } = render(<LoadingSpinner size="inline" />);
    const spinner = container.querySelector('span');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
  });

  it('omits the accessible name when ariaLabel is empty', () => {
    const { container } = render(<LoadingSpinner ariaLabel="" size="medium" />);
    const spinner = container.querySelector('span');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
    expect(spinner?.hasAttribute('aria-label')).toBe(false);
  });

  it('exposes ariaLabel for inline when provided', () => {
    render(<LoadingSpinner ariaLabel="Working" size="inline" />);
    expect(screen.getByLabelText('Working')).toBeTruthy();
  });

  it('merges className onto the spinner', () => {
    const { container } = render(
      <LoadingSpinner ariaLabel="L" className="custom-spinner" size="small" />
    );
    const spinner = container.querySelector('span');
    expect(spinner?.classList.contains('custom-spinner')).toBe(true);
  });
});
