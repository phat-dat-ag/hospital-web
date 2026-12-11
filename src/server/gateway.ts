import 'server-only';

import { z } from 'zod';

import { getConfig } from './config';

const routes = {
  login: { path: '/auth/login', method: 'POST' },
  register: { path: '/auth/register', method: 'POST' },
  refresh: { path: '/auth/refresh', method: 'POST' },
  logout: { path: '/auth/logout', method: 'POST' },
  doctorAssignments: {
    path: '/api/v1/hospital/outpatient/room-encounters/assigned?size=1',
    method: 'GET',
  },
  ancillaryGrants: {
    path: '/api/v1/hospital/outpatient/ancillary/service-grants?size=1',
    method: 'GET',
  },
  workspaceGrants: {
    path: '/api/v1/hospital/outpatient/workspace-grants',
    method: 'GET',
  },
} as const;

export class GatewayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly requestId: string,
  ) {
    super('Gateway request failed');
  }
}

const failure = z.object({ code: z.string() });

type GatewayOptions = {
  body?: object;
  bearer?: string;
};

export async function gateway<T>(
  route: keyof typeof routes,
  schema: z.ZodType<T>,
  options: GatewayOptions = {},
): Promise<T> {
  const { path, method } = routes[route];
  const url = new URL(path, getConfig().GATEWAY_BASE_URL);
  let requestId: string = crypto.randomUUID();
  const headers = new Headers({
    'X-Correlation-ID': requestId,
    Accept: 'application/json',
  });

  if (options.body) headers.set('Content-Type', 'application/json');
  if (options.bearer) headers.set('Authorization', 'Bearer ' + options.bearer);

  let response: Response;
  let json: unknown;

  try {
    response = await fetch(url, {
      method,
      body: options.body && JSON.stringify(options.body),
      headers,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(18_000),
    });

    const upstreamId = response.headers.get('X-Correlation-ID');

    if (upstreamId && /^[\w.-]{1,128}$/.test(upstreamId)) {
      requestId = upstreamId;
    }

    if (response.headers.get('content-type')?.includes('json')) {
      json = await response.json();
    }
  } catch {
    throw new GatewayError(502, 'WEB_UPSTREAM_UNAVAILABLE', requestId);
  }

  if (!response.ok) {
    throw new GatewayError(
      response.status,
      failure.safeParse(json).data?.code ?? '',
      requestId,
    );
  }

  const result = z
    .object({ success: z.literal(true), data: schema })
    .safeParse(json);

  if (!result.success) {
    throw new GatewayError(502, 'WEB_INVALID_RESPONSE', requestId);
  }

  return result.data.data;
}
