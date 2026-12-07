import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Button } from './Button';

afterEach(() => {
  cleanup();
});

describe('Button', () => {
  it('renders the shared button for the default primary variant', () => {
    render(<Button isLoading>Save</Button>);
    const button = screen.getByRole('button');
    expect(button.textContent).toBe('Save');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.querySelector('svg')).toBeNull();
  });

  it('renders an anchor when href is set', () => {
    render(<Button href="/account">Account</Button>);
    const link = screen.getByRole('link', { name: 'Account' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/account');
  });
});
