import type { Request } from 'express';

import { PAGINATION } from '@podverse/helpers';

export function getPaginationParams(req: Request) {
  const pageValue = req.query.page;
  const page =
    typeof pageValue === 'number'
      ? pageValue
      : typeof pageValue === 'string'
        ? parseInt(pageValue, 10) || 1
        : 1;
  const limit = PAGINATION.DEFAULT_LIMIT;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export type PaginatedData<T> = {
  results: T[];
  count: number | null;
};
