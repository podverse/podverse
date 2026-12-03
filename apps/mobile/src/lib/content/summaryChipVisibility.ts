import { hasDescriptionProse } from '@podverse/helpers';

export type ProseChipVisibility = 'hide' | 'pending' | 'show';

/**
 * Summary stays up while notes are still loading, unless this item was already learned to have
 * none. A settled read replaces that memory.
 */
export const summaryChipVisibility = (input: {
  itemLoaded: boolean;
  learned: boolean | undefined;
  prose: boolean;
  settled: boolean;
}): ProseChipVisibility => {
  if (input.itemLoaded && input.settled) {
    return input.prose ? 'show' : 'hide';
  }
  if (input.prose || input.learned === true) {
    return 'show';
  }
  if (input.learned === false) {
    return 'hide';
  }
  return 'pending';
};

/**
 * About is not the open section, so an unknown channel leaves it out. Once the channel is here,
 * prose or an RSS or website link puts it back in place.
 */
export const aboutChipVisibility = (input: {
  channelLoaded: boolean;
  learned: boolean | undefined;
  offered: boolean;
}): 'hide' | 'show' => {
  if (input.channelLoaded) {
    return input.offered ? 'show' : 'hide';
  }
  return input.learned === true ? 'show' : 'hide';
};

/** Payload prose, or notes a settled read already has. */
export const descriptionViewHasProse = (
  payload: Parameters<typeof hasDescriptionProse>[0],
  resolved: { html: string | null; preview: string } | null
): boolean => {
  if (hasDescriptionProse(payload)) {
    return true;
  }
  if (resolved === null) {
    return false;
  }
  return (
    (resolved.html !== null && resolved.html.length > 0) || resolved.preview.length > 0
  );
};
