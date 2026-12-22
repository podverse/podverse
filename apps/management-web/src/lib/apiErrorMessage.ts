import { getOwnPropertyValue, isPlainObject } from '@podverse/helpers';

export const readApiErrorMessage = (error: unknown): string | undefined => {
  if (!isPlainObject(error)) {
    return undefined;
  }
  const response = getOwnPropertyValue(error, 'response');
  if (!isPlainObject(response)) {
    return undefined;
  }
  const data = getOwnPropertyValue(response, 'data');
  if (!isPlainObject(data)) {
    return undefined;
  }
  const message = getOwnPropertyValue(data, 'message');
  return typeof message === 'string' ? message : undefined;
};

export const readApiErrorStatus = (error: unknown): number | undefined => {
  if (!isPlainObject(error)) {
    return undefined;
  }
  const response = getOwnPropertyValue(error, 'response');
  if (!isPlainObject(response)) {
    return undefined;
  }
  const status = getOwnPropertyValue(response, 'status');
  return typeof status === 'number' ? status : undefined;
};
