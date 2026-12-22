import type { AuthContext } from '@podverse/http-request-core';
import type { AxiosRequestConfig } from '@podverse/http-request-core';
import { request, toAuthHeaders } from '@podverse/http-request-core';

const hasBrowserWindow = (): boolean => {
  return typeof globalThis !== 'undefined' && 'window' in globalThis;
};

const stringHeadersFromConfig = (
  headers: AxiosRequestConfig['headers']
): Record<string, string> => {
  const out: Record<string, string> = {};
  if (headers === undefined) {
    return out;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      out[key] = value;
    }
  }
  return out;
};

export type AbortOpts = { controller: AbortController; timeoutMs: number };

export type ApiClientBaseConfig = {
  protocol: string;
  host: string;
  port?: string | number;
  prefix?: string;
  version?: string;
};

export type RuntimeApiConfig = {
  public: {
    api: {
      prefix?: string;
      version?: string;
      ssr: { protocol: string; host: string; port?: string | number };
      client: { protocol: string; host: string; port?: string | number };
    };
  };
};

export interface ApiRequestParams {
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  config?: AxiosRequestConfig;
  abort?: AbortOpts;
  userAgent?: string;
}

export type ManagementApiRequestServiceParams = {
  base?: ApiClientBaseConfig;
  authContext?: AuthContext;
  jwt?: string;
};

export class ManagementApiRequestService {
  private static defaultBase: ApiClientBaseConfig | undefined;

  private apiBase: string;
  private authContext?: AuthContext;

  static configureDefaultBase(base: ApiClientBaseConfig): void {
    this.defaultBase = base;
  }

  constructor(params?: ManagementApiRequestServiceParams) {
    const base = params?.base === undefined ? ManagementApiRequestService.defaultBase : params.base;
    if (base === undefined) {
      throw new Error(
        'ManagementApiRequestService base URL is not configured. Call configureDefaultBase() or pass constructor params with base.'
      );
    }
    const authContext = params?.authContext;
    const jwt = params?.jwt;

    const { protocol, host, port } = base;
    const portPart = port ? `:${port}` : '';
    this.apiBase = `${protocol}://${host}${portPart}${base.prefix?.replace(/\/$/, '') || ''}${base.version || ''}`;
    this.authContext =
      authContext ?? (jwt ? { mode: 'cookie', cookieName: 'pv_mgmt_auth', token: jwt } : undefined);
  }

  async apiRequest<T>({
    path,
    method = 'GET',
    data,
    config: requestConfig = {},
    abort,
    userAgent,
  }: ApiRequestParams): Promise<T> {
    const hasWindow = hasBrowserWindow();
    const authHeaders = toAuthHeaders(this.authContext);
    const existingHeaders = stringHeadersFromConfig(requestConfig.headers);
    const mergedConfig = {
      ...requestConfig,
      ...(userAgent ? { userAgent } : {}),
      ...(hasWindow ? { withCredentials: true } : {}),
      headers: {
        ...existingHeaders,
        ...authHeaders,
      },
    };

    const options =
      method === 'GET' ? { method, ...mergedConfig } : { method, data, ...mergedConfig };

    const response = await request<T>(`${this.apiBase}${path}`, options, abort);
    return response.data;
  }
}

export const createManagementApiClientFromConfig = (params: {
  config: RuntimeApiConfig;
  useSSR?: boolean;
  authContext?: AuthContext;
  jwt?: string;
}): ManagementApiRequestService => {
  const { config, useSSR, authContext, jwt } = params;
  const hasWindow = hasBrowserWindow();
  const target =
    useSSR === undefined
      ? !hasWindow
        ? config.public.api.ssr
        : config.public.api.client
      : useSSR
        ? config.public.api.ssr
        : config.public.api.client;

  const base: ApiClientBaseConfig = {
    protocol: target.protocol,
    host: target.host,
    port: target.port,
    prefix: config.public.api.prefix,
    version: config.public.api.version,
  };

  ManagementApiRequestService.configureDefaultBase(base);

  return new ManagementApiRequestService({
    base: {
      ...base,
    },
    authContext,
    jwt,
  });
};
