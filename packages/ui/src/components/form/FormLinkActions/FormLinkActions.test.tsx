import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { FormLinkActions } from './FormLinkActions';

import styles from './FormLinkActions.module.scss';

const stylesheet = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'FormLinkActions.module.scss'),
  'utf8'
);

afterEach(() => {
  cleanup();
});

describe('FormLinkActions', () => {
  it('defaults to a left-aligned row with a gap between links', () => {
    const { container } = render(
      <FormLinkActions>
        <button type="button">Forgot Password</button>
        <button type="button">Sign Up</button>
      </FormLinkActions>
    );

    const linksClass = styles.links;
    if (linksClass === undefined) {
      throw new Error('links class missing from CSS module');
    }
    const row = container.querySelector(`.${linksClass}`);
    expect(row).not.toBeNull();
    expect(row?.classList.contains(linksClass)).toBe(true);
    expect(row?.children).toHaveLength(2);
    expect(stylesheet).toContain('justify-content: flex-start');
    expect(stylesheet).toContain('gap: var(--spacing-2xl)');
  });
});
