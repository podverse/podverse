import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Divider } from './Divider';

afterEach(() => {
  cleanup();
});

describe('Divider', () => {
  it('passes className and withSpacing to the shared divider', () => {
    const { rerender } = render(<Divider className="section-rule" />);
    const plain = screen.getByRole('separator');
    expect(plain.tagName).toBe('HR');
    expect(plain.getAttribute('role')).toBe('separator');
    expect(plain.classList.contains('section-rule')).toBe(true);
    const plainCount = plain.classList.length;

    rerender(<Divider className="section-rule" withSpacing />);
    const spaced = screen.getByRole('separator');
    expect(spaced.classList.contains('section-rule')).toBe(true);
    expect(spaced.classList.length).toBe(plainCount + 1);
  });
});
