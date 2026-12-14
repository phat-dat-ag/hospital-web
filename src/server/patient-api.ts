import 'server-only';

import { z } from 'zod';

import { gateway } from './gateway';

const portal = '/api/v1/hospital/patient-portal';

const profile = z.object({
  familyName: z.string().nullable(),
  givenName: z.string(),
  dateOfBirth: z.iso.date().nullable(),
  sexAtBirth: z.enum(['female', 'male', 'intersex', 'unknown']).nullable(),
});

const clinicalOutcome = z.enum(['completed_care', 'incomplete_care']);
const encounterStatus = z.enum([
  'scheduled',
  'arrived',
  'in_progress',
  'paused',
  'completed',
  'cancelled',
  'skipped',
  'left_during_care',
]);

const visit = z.object({
  visitId: z.uuid(),
  visitDate: z.iso.date(),
  status: z.union([
    encounterStatus,
    z.enum(['open', 'finalized', 'administratively_closed']),
  ]),
  clinicalOutcome: clinicalOutcome.nullable(),
});

const history = z.object({
  items: z.array(visit),
  hasNext: z.boolean(),
});

const summary = z.object({
  visit,
  rooms: z.array(z.object({ name: z.string(), status: encounterStatus })),
  signedConclusion: z.string().nullable(),
});

export type PatientProfile = z.infer<typeof profile>;

export type PatientVisit = z.infer<typeof visit>;

export async function readPatientProfile(bearer: string) {
  return gateway({ method: 'GET', path: portal + '/profile' }, profile, {
    bearer,
  });
}

export async function readPatientHistory(bearer: string, page: number) {
  return gateway({ method: 'GET', path: portal + '/visits' }, history, {
    bearer,
    query: new URLSearchParams({ page: String(page) }),
  });
}

export async function readPatientSummary(bearer: string, visitId: string) {
  return gateway(
    { method: 'GET', path: portal + '/visits/' + visitId },
    summary,
    {
      bearer,
    },
  );
}
