import { asc } from 'drizzle-orm';

import { isPlainObject } from '@podverse/helpers';
import type { DTOAccount, DTOPerson } from '@podverse/helpers/dto';
import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
} from '@podverse/helpers-requests';

import { requestWithMobileAuthRefresh } from '../../auth/authRequestWithRefresh';
import { getDb, initializeDatabase, schema } from '../db';
import type { MobileAuthRequestContext } from './types';

const MAX_PAGES = 5;

type AccountRefreshParams = {
  range: QueryParamsStatsRange | null;
  sort: QueryParamsSubscribedFullSort;
};

type PersonRefreshParams = {
  query: string;
  range: QueryParamsStatsRange;
  sort: 'recent' | 'top';
};

const isAccountSnapshot = (value: unknown): value is DTOAccount =>
  isPlainObject(value) &&
  typeof value.id === 'number' &&
  typeof value.id_text === 'string' &&
  typeof value.verified === 'boolean';

const isPersonSnapshot = (value: unknown): value is DTOPerson =>
  isPlainObject(value) &&
  typeof value.id_text === 'string' &&
  typeof value.display_name === 'string';

const accountFromPayload = (raw: string): DTOAccount | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isAccountSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const personFromPayload = (raw: string): DTOPerson | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPersonSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const replaceAccounts = async (accounts: DTOAccount[]): Promise<void> => {
  const updatedAt = Date.now();
  await getDb().delete(schema.followedAccount);
  if (accounts.length === 0) {
    return;
  }
  await getDb()
    .insert(schema.followedAccount)
    .values(
      accounts.map((account, listIndex) => ({
        idText: account.id_text,
        listIndex,
        payloadJson: JSON.stringify(account),
        updatedAt,
      }))
    );
};

const replacePeople = async (people: DTOPerson[]): Promise<void> => {
  const updatedAt = Date.now();
  await getDb().delete(schema.followedPerson);
  if (people.length === 0) {
    return;
  }
  await getDb()
    .insert(schema.followedPerson)
    .values(
      people.map((person, listIndex) => ({
        idText: person.id_text,
        listIndex,
        payloadJson: JSON.stringify(person),
        updatedAt,
      }))
    );
};

export const followedDirectoryRepository = {
  listAccountsCached: async (): Promise<DTOAccount[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.followedAccount)
      .orderBy(asc(schema.followedAccount.listIndex));
    return rows.flatMap((row) => {
      const account = accountFromPayload(row.payloadJson);
      return account === null ? [] : [account];
    });
  },

  listPeopleCached: async (): Promise<DTOPerson[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.followedPerson)
      .orderBy(asc(schema.followedPerson.listIndex));
    return rows.flatMap((row) => {
      const person = personFromPayload(row.payloadJson);
      return person === null ? [] : [person];
    });
  },

  refreshAccounts: async (
    context: MobileAuthRequestContext,
    params: AccountRefreshParams
  ): Promise<DTOAccount[]> => {
    await initializeDatabase();
    const accounts: DTOAccount[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const response = await requestWithMobileAuthRefresh(context, async (api) =>
        api.reqAccountGetMany({
          page,
          range: params.sort === 'top' ? params.range : null,
          sort: params.sort === 'oldest' ? 'recent' : params.sort,
          type: 'subscribed',
        })
      );
      accounts.push(...response.data);
      const limit = response.meta.limit;
      const total = response.meta.count;
      if (
        response.data.length === 0 ||
        response.data.length < limit ||
        (typeof total === 'number' && accounts.length >= total)
      ) {
        break;
      }
    }
    await replaceAccounts(accounts);
    return accounts;
  },

  refreshPeople: async (
    context: MobileAuthRequestContext,
    params: PersonRefreshParams
  ): Promise<DTOPerson[]> => {
    await initializeDatabase();
    const people: DTOPerson[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const response = await requestWithMobileAuthRefresh(context, async (api) =>
        api.reqPersonListSubscribed({
          limit: 50,
          page,
          q: params.query,
          range: params.range,
          sort: params.sort,
        })
      );
      people.push(...response.data);
      if (
        response.data.length === 0 ||
        response.data.length < response.meta.limit ||
        people.length >= response.meta.count
      ) {
        break;
      }
    }
    if (params.query === '') {
      await replacePeople(people);
    }
    return people;
  },

  clear: async (): Promise<void> => {
    await initializeDatabase();
    await getDb().delete(schema.followedAccount);
    await getDb().delete(schema.followedPerson);
  },
};
