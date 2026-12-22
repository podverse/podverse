import { resolveSharableStatusId } from './resolveSharableStatusId.js';

type AccountWireInput = {
  sharable_status_id?: number | null;
  sharable_status?: unknown;
  account?: AccountWireInput;
};

/**
 * Serializes account entities for API responses: canonical `sharable_status_id` only,
 * never nested `sharable_status` relation objects.
 */
export function accountToJson<T extends AccountWireInput>(account: T): Omit<T, 'sharable_status'> {
  const { sharable_status: _sharableStatus, ...result } = account;
  const sharableStatusId = resolveSharableStatusId(account);

  if (sharableStatusId !== undefined) {
    Object.assign(result, { sharable_status_id: sharableStatusId });
  }

  if (result.account !== null && result.account !== undefined) {
    Object.assign(result, { account: accountToJson(result.account) });
  }

  return result;
}

export function accountsToJson<T extends AccountWireInput>(
  accounts: T[]
): Array<Omit<T, 'sharable_status'>> {
  return accounts.map(accountToJson);
}
