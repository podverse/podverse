import { describe, expect, it } from 'vitest';

import {
  apiDocsUrl,
  apiDocsYamlUrl,
  copyMarkdownAppLinkTarget,
  getCopyMarkdownDetails,
  getCopyMarkdownIntro,
  parseCopyMarkdown,
} from './copyMarkdown.js';

describe('parseCopyMarkdown', () => {
  it('parses heading, paragraphs, list, and a link', () => {
    const blocks = parseCopyMarkdown(
      [
        '# Taste Profile',
        '',
        'Rankings use unique listeners so people can find shows they like.',
        '',
        '- Data stays on Podverse servers.',
        '- We never sell it.',
        '',
        'You can change this later in [settings](/settings).',
      ].join('\n')
    );

    expect(blocks).toEqual([
      { type: 'heading', level: 1, text: 'Taste Profile' },
      {
        type: 'paragraph',
        spans: [
          {
            type: 'text',
            text: 'Rankings use unique listeners so people can find shows they like.',
          },
        ],
      },
      {
        type: 'list',
        items: [
          [{ type: 'text', text: 'Data stays on Podverse servers.' }],
          [{ type: 'text', text: 'We never sell it.' }],
        ],
      },
      {
        type: 'paragraph',
        spans: [
          { type: 'text', text: 'You can change this later in ' },
          { type: 'link', text: 'settings', href: '/settings' },
          { type: 'text', text: '.' },
        ],
      },
    ]);
  });

  it('parses heading levels and strong spans', () => {
    const blocks = parseCopyMarkdown(
      [
        '# The Service',
        '',
        '## Listen Statistics',
        '',
        '- **Accept All** — Analytics cookies.',
        '- Essential only.',
      ].join('\n')
    );

    expect(blocks).toEqual([
      { type: 'heading', level: 1, text: 'The Service' },
      { type: 'heading', level: 2, text: 'Listen Statistics' },
      {
        type: 'list',
        items: [
          [
            { type: 'strong', text: 'Accept All' },
            { type: 'text', text: ' — Analytics cookies.' },
          ],
          [{ type: 'text', text: 'Essential only.' }],
        ],
      },
    ]);
  });

  it('returns an empty list for blank input', () => {
    expect(parseCopyMarkdown('   ')).toEqual([]);
  });

  it('keeps a web region when surface is omitted', () => {
    const blocks = parseCopyMarkdown(
      [
        'Intro.',
        '',
        '{{web}}',
        '{{image:app_store}}(https://apps.apple.com/us/app/podverse/id1390888454?mt=8)',
        '{{/web}}',
        '',
        'After.',
      ].join('\n')
    );

    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ type: 'text', text: 'Intro.' }] },
      {
        type: 'image',
        key: 'app_store',
        href: 'https://apps.apple.com/us/app/podverse/id1390888454?mt=8',
      },
      { type: 'paragraph', spans: [{ type: 'text', text: 'After.' }] },
    ]);
  });

  it('skips a web region when surface is mobile', () => {
    const blocks = parseCopyMarkdown(
      [
        'Intro.',
        '',
        '{{web}}',
        '{{image:app_store}}(https://apps.apple.com/us/app/podverse/id1390888454?mt=8)',
        '{{image:google_play}}(https://play.google.com/store/apps/details?id=com.podverse)',
        '{{/web}}',
        '',
        'After.',
      ].join('\n'),
      { surface: 'mobile' }
    );

    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ type: 'text', text: 'Intro.' }] },
      { type: 'paragraph', spans: [{ type: 'text', text: 'After.' }] },
    ]);
  });

  it('parses image directives', () => {
    const blocks = parseCopyMarkdown(
      [
        '{{image:app_store}}(https://apps.apple.com/us/app/podverse/id1390888454?mt=8)',
        '{{image:google_play}}(https://play.google.com/store/apps/details?id=com.podverse)',
        '{{image:f_droid}}(https://f-droid.org/en/packages/com.podverse.fdroid/)',
      ].join('\n'),
      { surface: 'web' }
    );

    expect(blocks).toEqual([
      {
        type: 'image',
        key: 'app_store',
        href: 'https://apps.apple.com/us/app/podverse/id1390888454?mt=8',
      },
      {
        type: 'image',
        key: 'google_play',
        href: 'https://play.google.com/store/apps/details?id=com.podverse',
      },
      {
        type: 'image',
        key: 'f_droid',
        href: 'https://f-droid.org/en/packages/com.podverse.fdroid/',
      },
    ]);
  });

  it('parses an allowlisted app link token', () => {
    const blocks = parseCopyMarkdown('Open the [API Reference]({{api_reference}}).');

    expect(blocks).toEqual([
      {
        type: 'paragraph',
        spans: [
          { type: 'text', text: 'Open the ' },
          { type: 'app_link', key: 'api_reference', text: 'API Reference' },
          { type: 'text', text: '.' },
        ],
      },
    ]);
  });

  it('leaves an unknown app link token as plain text', () => {
    const blocks = parseCopyMarkdown('See [later]({{not_a_real_link}}) today.');

    expect(blocks).toEqual([
      {
        type: 'paragraph',
        spans: [
          { type: 'text', text: 'See ' },
          { type: 'text', text: 'later' },
          { type: 'text', text: ' today.' },
        ],
      },
    ]);
  });

  it('parses a described link block', () => {
    const blocks = parseCopyMarkdown(
      [
        'Before.',
        '',
        '{{described_link:api_reference}}',
        'API Reference',
        'Opens the interactive API reference served by this server.',
        '{{/described_link}}',
        '',
        'After.',
      ].join('\n')
    );

    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ type: 'text', text: 'Before.' }] },
      {
        type: 'described_link',
        key: 'api_reference',
        title: 'API Reference',
        description: 'Opens the interactive API reference served by this server.',
      },
      { type: 'paragraph', spans: [{ type: 'text', text: 'After.' }] },
    ]);
  });

  it('drops a described link with an unknown key', () => {
    const blocks = parseCopyMarkdown(
      ['{{described_link:nope}}', 'Title', 'Description.', '{{/described_link}}'].join('\n')
    );

    expect(blocks).toEqual([]);
  });

  it('drops unknown directive lines', () => {
    const blocks = parseCopyMarkdown(['Before.', '', '{{future_widget}}', '', 'After.'].join('\n'));

    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ type: 'text', text: 'Before.' }] },
      { type: 'paragraph', spans: [{ type: 'text', text: 'After.' }] },
    ]);
  });
});

describe('copyMarkdownAppLinkTarget', () => {
  it('appends /docs after removing one trailing slash from the API base', () => {
    expect(apiDocsUrl('http://localhost:4030/api/v2/')).toBe('http://localhost:4030/api/v2/docs');
    expect(apiDocsUrl('http://localhost:4030/api/v2')).toBe('http://localhost:4030/api/v2/docs');
    expect(copyMarkdownAppLinkTarget('api_reference', 'http://localhost:4030/api/v2/')).toEqual({
      href: 'http://localhost:4030/api/v2/docs',
      external: true,
    });
  });

  it('appends /docs.yaml after removing one trailing slash from the API base', () => {
    expect(apiDocsYamlUrl('http://localhost:4030/api/v2/')).toBe(
      'http://localhost:4030/api/v2/docs.yaml'
    );
    expect(copyMarkdownAppLinkTarget('api_spec', 'http://localhost:4030/api/v2')).toEqual({
      href: 'http://localhost:4030/api/v2/docs.yaml',
      external: true,
    });
  });

  it('points Developer settings at the settings tab on this site', () => {
    expect(copyMarkdownAppLinkTarget('settings_developer', 'http://localhost:4030/api/v2')).toEqual(
      {
        href: '/settings?tab=developer',
        external: false,
      }
    );
  });
});

describe('getCopyMarkdownIntro', () => {
  it('returns the text before the first heading', () => {
    expect(
      getCopyMarkdownIntro(['Intro paragraph.', '', '# Details', '', 'More detail.'].join('\n'))
    ).toBe('Intro paragraph.');
  });

  it('returns the full document when there is no heading', () => {
    expect(getCopyMarkdownIntro('Only this.')).toBe('Only this.');
  });
});

describe('getCopyMarkdownDetails', () => {
  it('returns the document from the first heading when leading prose is separate', () => {
    expect(
      getCopyMarkdownDetails(['Intro paragraph.', '', '# Details', '', 'More detail.'].join('\n'))
    ).toBe(['# Details', '', 'More detail.'].join('\n'));
  });

  it('is empty when the intro already is the whole document', () => {
    expect(getCopyMarkdownDetails('Only this.')).toBe('');
    expect(getCopyMarkdownDetails('# Starts with a heading\n\nBody.')).toBe('');
  });
});
