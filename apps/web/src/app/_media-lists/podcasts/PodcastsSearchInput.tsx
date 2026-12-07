'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { ListSearchInput } from '@podverse/ui';

import { PODCASTS_FILTER_MAX_LENGTH } from './podcastsFilter';

const SEARCH_INPUT_ID = 'podcasts-subscribed-search';

interface PodcastsSearchInputProps {
  onChange: (term: string) => void;
  value: string;
}

/**
 * Directory search over the subscribed list already in memory.
 *
 * The placeholder is the visible hint. The accessible name stays on the input so the field
 * remains named after the placeholder disappears.
 */
export const PodcastsSearchInput: React.FC<PodcastsSearchInputProps> = ({ onChange, value }) => {
  const tSubscriptions = useTranslations('subscriptions');
  const tMisc = useTranslations('misc');

  return (
    <ListSearchInput
      aria-label={tSubscriptions('filter.label')}
      clearButton={{ ariaLabel: tMisc('clear_search'), onClear: () => onChange('') }}
      id={SEARCH_INPUT_ID}
      maxLength={PODCASTS_FILTER_MAX_LENGTH}
      name={SEARCH_INPUT_ID}
      placeholder={tSubscriptions('filter.by_title')}
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
};
