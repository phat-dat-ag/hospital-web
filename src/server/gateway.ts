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

const outpatient = '/api/v1/hospital/outpatient';

const adminHospital = '/api/v1/hospital/admin';

export const adminRoutes = {
  accounts: { method: 'GET', path: '/admin/users' },
  account: (id: string) => ({ method: 'GET', path: `/admin/users/${id}` }),
  activation: (id: string) => ({
    method: 'PATCH',
    path: `/admin/users/${id}/activation`,
  }),
  role: (id: string) => ({ method: 'PATCH', path: `/admin/users/${id}/role` }),
  access: (id: string) => ({
    method: 'GET',
    path: `${adminHospital}/accounts/${id}/access`,
  }),
  options: { method: 'GET', path: `${adminHospital}/access-options` },
  grant: (id: string) => ({
    method: 'POST',
    path: `${adminHospital}/accounts/${id}/assignments`,
  }),
  revoke: (id: string, assignmentId: string) => ({
    method: 'DELETE',
    path: `${adminHospital}/accounts/${id}/assignments/${assignmentId}`,
  }),
  link: (id: string) => ({
    method: 'PUT',
    path: `${adminHospital}/accounts/${id}/doctor-profile`,
  }),
} as const;

export const outpatientRoutes = {
  issue: { method: 'POST', path: `${outpatient}/reception/tickets` },
  callReception: { method: 'POST', path: `${outpatient}/reception/calls` },
  receptionTicket: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/reception/tickets/${id}`,
  }),
  findPatient: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/reception/tickets/${id}/patient-lookup`,
  }),
  createPatient: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/reception/tickets/${id}/patient`,
  }),
  registerVisit: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/reception/tickets/${id}/visit`,
  }),
  rooms: { method: 'GET', path: `${outpatient}/rooms` },
  cashierLookup: {
    method: 'POST',
    path: `${outpatient}/cashier/visits/lookup`,
  },
  visit: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/visits/${id}`,
  }),
  payment: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/visits/${id}/examination-payment`,
  }),
  settlementReview: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/visits/${id}/settlement-review`,
  }),
  settlement: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/visits/${id}/settlement`,
  }),
  roomQueue: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/rooms/${id}/tickets`,
  }),
  current: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/rooms/${id}/tickets/current`,
  }),
  callRoom: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/rooms/${id}/calls`,
  }),
  changeTicket: (roomId: string, id: string, action: 'miss' | 'recover') => ({
    method: 'POST',
    path: `${outpatient}/rooms/${roomId}/tickets/${id}/${action}`,
  }),
  progress: (id: string) => ({
    method: 'GET',
    path: `${outpatient}/visits/${id}/progress`,
  }),
  doctors: { method: 'GET', path: '/api/v1/hospital/doctors' },
  physician: (id: string) => ({
    method: 'PUT',
    path: `${outpatient}/room-encounters/${id}/physician`,
  }),
  arrival: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/room-encounters/${id}/arrival`,
  }),
  skipRoom: (id: string) => ({
    method: 'POST',
    path: `${outpatient}/room-encounters/${id}/skip`,
  }),
} as const;

const pharmacy = `${outpatient}/pharmacy/visits`;

export const pharmacyRoutes = {
  lookup: { method: 'POST', path: `${pharmacy}/lookup` },
  prescriptions: (visitId: string) => ({
    method: 'GET',
    path: `${pharmacy}/${visitId}/prescriptions`,
  }),
  review: (visitId: string, prescriptionId: string) => ({
    method: 'GET',
    path: `${pharmacy}/${visitId}/prescriptions/${prescriptionId}/review`,
  }),
  sale: (visitId: string, prescriptionId: string, method: 'GET' | 'POST') => ({
    method,
    path: `${pharmacy}/${visitId}/prescriptions/${prescriptionId}/sale`,
  }),
} as const;

export class GatewayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly requestId: string,
    readonly details: { code: string; resourceId?: string }[] = [],
  ) {
    super('Gateway request failed');
  }
}

const failure = z.object({
  code: z.string(),
  error: z
    .object({
      details: z.array(
        z.object({
          code: z.string().regex(/^[A-Z0-9_]{1,80}$/),
          message: z.string(),
        }),
      ),
    })
    .nullish(),
});

type GatewayRoute = keyof typeof routes | { path: string; method: string };

type GatewayOptions = {
  body?: object;
  bearer?: string;
  query?: URLSearchParams;
  idempotencyKey?: string;
};

export async function gateway<T>(
  route: GatewayRoute,
  schema: z.ZodType<T>,
  options: GatewayOptions = {},
): Promise<T> {
  const { path, method } = typeof route === 'string' ? routes[route] : route;
  const url = new URL(path, getConfig().GATEWAY_BASE_URL);

  if (options.query) {
    url.search = options.query.toString();
  }

  let requestId: string = crypto.randomUUID();
  const headers = new Headers({
    'X-Correlation-ID': requestId,
    Accept: 'application/json',
  });

  if (options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (options.bearer) {
    headers.set('Authorization', 'Bearer ' + options.bearer);
  }

  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey);
  }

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

    if (response.status === 204) {
      json = { success: true, data: null };
    } else if (response.headers.get('content-type')?.includes('json')) {
      json = await response.json();
    }
  } catch {
    throw new GatewayError(502, 'WEB_UPSTREAM_UNAVAILABLE', requestId);
  }

  if (!response.ok) {
    const parsed = failure.safeParse(json).data;

    throw new GatewayError(
      response.status,
      parsed?.code ?? '',
      requestId,
      parsed?.error?.details.map(({ code, message }) => ({
        code,
        resourceId: z.uuid().safeParse(message).data,
      })),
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
