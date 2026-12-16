export type ClipAuthoringPress = 'edit' | 'save' | 'delete';

/**
 * What an edit, save, or delete may do before it starts.
 * Delete always runs.
 * Edit and save ask for an account when signed out.
 * An unknown tier continues, and a later failure reports the server's answer.
 * A known tier that may author clips continues.
 * A known tier that may not opens the membership gate and starts nothing.
 */
export function clipAuthoringPressAccess(input: {
  press: ClipAuthoringPress;
  isSignedIn: boolean;
  isTierKnown: boolean;
  authoringAllowed: boolean;
}): 'run' | 'login' | 'wait' | 'membership' {
  if (input.press === 'delete') {
    return 'run';
  }
  if (!input.isSignedIn) {
    return 'login';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  return input.authoringAllowed ? 'run' : 'membership';
}
