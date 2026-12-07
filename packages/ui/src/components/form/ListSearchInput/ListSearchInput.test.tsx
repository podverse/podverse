import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ListSearchInput } from './ListSearchInput';

afterEach(() => {
  cleanup();
});

describe('ListSearchInput', () => {
  it('shows a search mark that is not a button', () => {
    const { container } = render(
      <ListSearchInput
        aria-label="Search"
        onChange={vi.fn()}
        placeholder="Search by Title..."
        value=""
      />
    );

    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
  });
});
