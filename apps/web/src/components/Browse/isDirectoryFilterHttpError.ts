/**
 * Browse directory filter failures return 400 (off / rejected) or 503 (unavailable).
 */
export function isDirectoryFilterHttpError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false;
  }
  const response = error.response;
  if (typeof response !== 'object' || response === null || !('status' in response)) {
    return false;
  }
  const status = response.status;
  return status === 400 || status === 503;
}
