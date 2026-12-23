export type HomeFeedRowInteraction = {
  isPressable: boolean;
  accessibilityRole: 'button' | 'text';
};

/**
 * Interactive rows are buttons wired to a press handler. Informational rows (for example the
 * queue's Now Playing row) render as static text with no press handler or button role.
 */
export const resolveHomeFeedRowInteraction = (interactive: boolean): HomeFeedRowInteraction =>
  interactive
    ? { accessibilityRole: 'button', isPressable: true }
    : { accessibilityRole: 'text', isPressable: false };
