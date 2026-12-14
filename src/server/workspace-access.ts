import 'server-only';

import { cache } from 'react';
import { z } from 'zod';

import {
  resolveWorkspaces,
  roles,
  type WorkspaceId,
} from '@/features/workspaces/policy';

import { gateway, GatewayError } from './gateway';
import { readPatientProfile, type PatientProfile } from './patient-api';
import { requireSession } from './session';

const assignedPage = z.object({
  items: z.array(z.object({ encounterId: z.uuid() })),
});

const serviceGrants = z.array(
  z.object({
    serviceId: z.uuid(),
    code: z.string(),
    name: z.string(),
    canVerify: z.boolean(),
  }),
);

const staffGrants = z.object({
  roomCoordination: z.boolean(),
  cashier: z.boolean(),
  pharmacy: z.boolean(),
});

// A forbidden response confirms denial. Other failures leave the grant unknown.
async function discover<T>(request: Promise<T>) {
  try {
    return { data: await request };
  } catch (error) {
    if (error instanceof GatewayError) {
      return { issue: error.status === 403 ? undefined : error.requestId };
    }

    throw error;
  }
}

export const getWorkspaceAccess = cache(async () => {
  const { identity, tokens } = await requireSession();
  const bearer = tokens.accessToken;
  const issues: Partial<Record<WorkspaceId, string>> = {};

  if (identity.role === roles.patient) {
    let patientProfile: PatientProfile | undefined;
    let patientUnlinked = false;

    try {
      patientProfile = await readPatientProfile(bearer);
    } catch (error) {
      if (!(error instanceof GatewayError)) {
        throw error;
      }

      if (error.status === 403) {
        patientUnlinked = error.code === 'PATIENT_PORTAL_UNLINKED';
      } else {
        issues.patient = error.requestId;
      }
    }

    return {
      access: resolveWorkspaces(identity.role, {
        patientProfile: !!patientProfile,
      }),
      issues,
      patientProfile,
      patientUnlinked,
    };
  }

  if (identity.role === roles.doctor) {
    const profile = await discover(
      gateway('doctorAssignments', assignedPage, { bearer }),
    );

    if (profile.issue) issues.doctor = profile.issue;

    return {
      access: resolveWorkspaces(identity.role, {
        doctorProfile: !!profile.data,
      }),
      issues,
    };
  }

  if (identity.role === roles.staff) {
    const [scoped, ancillary] = await Promise.all([
      discover(gateway('workspaceGrants', staffGrants, { bearer })),
      discover(gateway('ancillaryGrants', serviceGrants, { bearer })),
    ]);

    if (scoped.issue) {
      issues.reception = scoped.issue;
      issues.cashier = scoped.issue;
      issues.pharmacy = scoped.issue;
    }
    if (ancillary.issue) issues.ancillary = ancillary.issue;

    return {
      access: resolveWorkspaces(identity.role, {
        ...scoped.data,
        ancillary: !!ancillary.data?.length,
      }),
      issues,
    };
  }

  return { access: resolveWorkspaces(identity.role), issues };
});
