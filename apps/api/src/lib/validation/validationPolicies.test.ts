import type { NextFunction, Request, Response } from 'express';
import Joi from 'joi';
import { describe, expect, it, vi } from 'vitest';

import {
  validateBodyObject,
  validateParamsObject,
  validateQueryObject,
} from './requestValidation.js';

type MockResponse = Pick<Response, 'status' | 'json'>;

function mockResponse(): MockResponse {
  const res: MockResponse = {
    status: vi.fn(),
    json: vi.fn(),
  };
  vi.mocked(res.status).mockReturnValue(res);
  return res;
}

function mockNext(): { next: NextFunction; calls: number } {
  const state = { calls: 0 };
  const next: NextFunction = () => {
    state.calls += 1;
  };
  return {
    next,
    get calls() {
      return state.calls;
    },
  };
}

describe('validateBodyObject (PVSA-007 stripUnknown)', () => {
  it('strips unexpected body keys and calls next on valid payloads', () => {
    const schema = Joi.object({
      title: Joi.string().required(),
    });

    const req: Pick<Request, 'body'> = {
      body: { title: 'ok', isAdmin: true, nested: { x: 1 } },
    };
    const res = mockResponse();
    const next = mockNext();

    validateBodyObject(schema, req, res, next.next);

    expect(res.status).not.toHaveBeenCalled();
    expect(next.calls).toBe(1);
    expect(req.body).toEqual({ title: 'ok' });
  });

  it('returns 400 when required fields are missing after strip', () => {
    const schema = Joi.object({
      title: Joi.string().required(),
    });

    const req: Pick<Request, 'body'> = {
      body: { extraOnly: 'x' },
    };
    const res = mockResponse();
    const next = mockNext();

    validateBodyObject(schema, req, res, next.next);

    expect(next.calls).toBe(0);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('still coerces position1 string to number before validation', () => {
    const schema = Joi.object({
      position1: Joi.number().required(),
    });

    const req: Pick<Request, 'body'> = {
      body: { position1: '3.5' },
    };
    const res = mockResponse();
    const next = mockNext();

    validateBodyObject(schema, req, res, next.next);

    expect(next.calls).toBe(1);
    expect(req.body).toEqual({ position1: 3.5 });
  });
});

describe('validateParamsObject (PVSA-007 stripUnknown)', () => {
  it('replaces params so stripped keys do not linger on req.params', () => {
    const schema = Joi.object({
      id: Joi.string().required(),
    });

    const req: Pick<Request, 'params'> = {
      params: { id: 'abc', impersonateUserId: 'evil' },
    };
    const res = mockResponse();
    const next = mockNext();

    validateParamsObject(schema, req, res, next.next);

    expect(next.calls).toBe(1);
    expect(req.params).toEqual({ id: 'abc' });
  });
});

describe('validateQueryObject (PVSA-007 stripUnknown)', () => {
  it('strips unexpected query keys by default', () => {
    const schema = Joi.object({
      page: Joi.string(),
    });

    const req: Pick<Request, 'query'> = {
      query: { page: '1', token: 'secret', inject: ['a', 'b'] },
    };
    const res = mockResponse();
    const next = mockNext();

    validateQueryObject(schema, req, res, next.next);

    expect(next.calls).toBe(1);
    expect(req.query).toEqual({ page: '1' });
  });

  it('preserves extra query keys when schema uses .unknown(true) (live item lists)', () => {
    const schema = Joi.object({
      liveItemType: Joi.string().required(),
    }).unknown(true);

    const req: Pick<Request, 'query'> = {
      query: {
        liveItemType: 'podcastLive',
        sortField: 'topPastWeek',
        page: '2',
      },
    };
    const res = mockResponse();
    const next = mockNext();

    validateQueryObject(schema, req, res, next.next);

    expect(next.calls).toBe(1);
    expect(req.query).toEqual({
      liveItemType: 'podcastLive',
      sortField: 'topPastWeek',
      page: '2',
    });
  });

  it('keeps validated defaults when req.query is a getter that reparses the URL', () => {
    const schema = Joi.object({
      page: Joi.number().integer().min(1).default(1),
    });

    let reads = 0;
    const req: Pick<Request, 'query'> = {
      query: {},
    };
    Object.defineProperty(req, 'query', {
      configurable: true,
      enumerable: true,
      get() {
        reads += 1;
        return {};
      },
    });
    const res = mockResponse();
    const next = mockNext();

    validateQueryObject(schema, req, res, next.next);

    expect(next.calls).toBe(1);
    expect(req.query).toEqual({ page: 1 });
    expect(reads).toBe(1);
  });
});
