/**
 * The section to show for this visit.
 *
 * About and Summary disappear when they have nothing to show. A request for one of those falls
 * through to the first section still offered. Any other requested section stays as requested,
 * including one this page is not offering.
 */
export function sectionWhenHidden<T extends string>(
  requested: T,
  offered: readonly T[]
): T | null {
  if (offered.includes(requested)) {
    return requested;
  }
  if (requested !== 'about' && requested !== 'summary') {
    return requested;
  }
  const next = offered[0];
  return next === undefined ? null : next;
}
