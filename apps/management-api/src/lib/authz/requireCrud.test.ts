import { requireCrud } from '@management-api/lib/authz/requireCrud.js';
import type { NextFunction } from 'express';
import { describe, expect, it, vi } from 'vitest';

import type { AuthzRequest, AuthzResponse } from './requireCrud.js';

function createMockReq(user?: Express.User): AuthzRequest {
  return { user };
}

function createMockRes(): {
  res: AuthzResponse;
  json: ReturnType<typeof vi.fn>;
  status: ReturnType<typeof vi.fn>;
} {
  const json = vi.fn();
  const status = vi.fn();
  const res: AuthzResponse = { status, json };
  status.mockReturnValue(res);
  return { res, json, status };
}

function createMockNext(): NextFunction {
  return vi.fn();
}

describe('requireCrud', () => {
  it('returns 401 when no user is authenticated', () => {
    const middleware = requireCrud('admins', 'read');
    const req = createMockReq();
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows superuser regardless of permissions', () => {
    const middleware = requireCrud('admins', 'read');
    const req = createMockReq({
      id: 1,
      id_text: 'su',
      admin_account_role_id: 1,
      role: 'superuser',
      permissions: null,
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 403 when non-superuser has no permissions', () => {
    const middleware = requireCrud('admins', 'read');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: null,
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when permission bit is not set', () => {
    const middleware = requireCrud('admins', 'create');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 0,
        feed_takedown_reasons_crud: 0,
        admins_crud: 2, // read only
        stats_crud: 0,
        billing_prices_crud: 0,
        bucket_crud: 0,
        embed_demo_crud: 0,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows when permission bit is set', () => {
    const middleware = requireCrud('admins', 'read');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 0,
        feed_takedown_reasons_crud: 0,
        admins_crud: 2, // read only
        stats_crud: 0,
        billing_prices_crud: 0,
        bucket_crud: 0,
        embed_demo_crud: 0,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('checks correct resource column', () => {
    const middleware = requireCrud('feeds', 'read');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 2, // read
        feed_takedown_reasons_crud: 0,
        admins_crud: 0,
        stats_crud: 0,
        billing_prices_crud: 0,
        bucket_crud: 0,
        embed_demo_crud: 0,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('checks billing price CRUD resource column', () => {
    const middleware = requireCrud('billing_prices', 'update');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 0,
        feed_takedown_reasons_crud: 0,
        admins_crud: 0,
        stats_crud: 0,
        billing_prices_crud: 4,
        bucket_crud: 0,
        embed_demo_crud: 0,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('checks bucket CRUD resource column', () => {
    const middleware = requireCrud('bucket', 'read');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 0,
        feed_takedown_reasons_crud: 0,
        admins_crud: 0,
        stats_crud: 0,
        billing_prices_crud: 0,
        bucket_crud: 2,
        embed_demo_crud: 0,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('checks embed demo CRUD resource column', () => {
    const middleware = requireCrud('embed_demo', 'update');
    const req = createMockReq({
      id: 2,
      id_text: 'admin',
      admin_account_role_id: 2,
      role: 'admin',
      permissions: {
        feeds_crud: 0,
        feed_takedown_reasons_crud: 0,
        admins_crud: 0,
        stats_crud: 0,
        billing_prices_crud: 0,
        bucket_crud: 0,
        embed_demo_crud: 4,
      },
    });
    const { res } = createMockRes();
    const next = createMockNext();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
