import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FilterInput } from './FilterInput';

afterEach(() => {
  cleanup();
});

describe('FilterInput', () => {
  it('shows a filter mark that is not a button', () => {
    const { container } = render(
      <FilterInput aria-label="Filter" onChange={vi.fn()} placeholder="Filter by Title" value="" />
    );

    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Filter' })).toBeTruthy();
  });
});
