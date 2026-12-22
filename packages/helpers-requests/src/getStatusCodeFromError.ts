export const getStatusCodeFromError = (error: unknown): number | null => {
  if (!error || typeof error !== 'object') {
    return null;
  }
  const maybeStatusCode = Reflect.get(error, 'statusCode');
  const maybeStatus = Reflect.get(error, 'status');
  if (typeof maybeStatusCode === 'number') {
    return maybeStatusCode;
  }
  if (typeof maybeStatus === 'number') {
    return maybeStatus;
  }
  return null;
};
