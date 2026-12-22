import type { MQQueueNameParamKey } from '@podverse/helpers';
import { validMQQueueNamesParamKeys } from '@podverse/helpers';

export const isMQQueueNameParamKey = (value: string): value is MQQueueNameParamKey =>
  validMQQueueNamesParamKeys.some((key) => key === value);

export const readQueueNameParam = (value: string | string[] | undefined): string | undefined => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === undefined || raw === '' ? undefined : raw;
};

export const readMessageBody = (body: unknown): string => (typeof body === 'string' ? body : '');

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
