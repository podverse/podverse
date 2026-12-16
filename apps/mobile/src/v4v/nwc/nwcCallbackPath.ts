import type { AuthStatus } from '../../auth/AuthProvider';

/**
 * A wallet callback can only wake an approval that is already waiting on this phone.
 * The path is matched after the scheme and the query are removed. Query keys are not read.
 * A custom-scheme host is taken from the original string, so `NWC` is not `nwc`.
 */

/**
 * `resume` continues a waiting approval. `skip` drops the link. `wait` keeps it until the
 * session is known.
 */
export type NwcCallbackResumeAction = 'resume' | 'skip' | 'wait';

const stripHashAndQuery = (value: string): string => {
  const hashIndex = value.indexOf('#');
  const withoutHash = hashIndex === -1 ? value : value.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  return queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
};

const pathAfterScheme = (value: string): string => {
  const marker = '://';
  const schemeIndex = value.indexOf(marker);
  return schemeIndex === -1 ? value : value.slice(schemeIndex + marker.length);
};

const pathSegments = (value: string): readonly string[] => {
  const stripped = stripHashAndQuery(value);
  let path = pathAfterScheme(stripped);
  if (stripped.startsWith('https://') || stripped.startsWith('http://')) {
    try {
      path = new URL(value).pathname;
    } catch {
      path = pathAfterScheme(stripped);
    }
  }
  return path.split('/').filter((segment) => segment.length > 0);
};

/** True only when the path is exactly `nwc/callback`. An extra segment is not a callback. */
export const isNwcCallbackPath = (value: string): boolean => {
  const segments = pathSegments(value);
  return segments.length === 2 && segments[0] === 'nwc' && segments[1] === 'callback';
};

/** An `nwc/callback` link resumes only for a signed-in session. */
export const nwcCallbackResumeAction = (status: AuthStatus): NwcCallbackResumeAction => {
  switch (status) {
    case 'authenticated':
      return 'resume';
    case 'unknown':
      return 'wait';
    case 'anonymous':
      return 'skip';
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
};
