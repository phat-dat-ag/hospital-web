import 'server-only';

import { cache } from 'react';
import { z } from 'zod';

import { resolveWorkspaces, roles } from '@/features/workspaces/policy';

import { gateway, GatewayError } from './gateway';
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

export const getWorkspaceAccess = cache(async () => {
  const { identity, tokens } = await requireSession();
  const bearer = tokens.accessToken;

  try {
    if (identity.role === roles.doctor) {
      await gateway('doctorAssignments', assignedPage, { bearer });

      return {
        access: resolveWorkspaces(identity.role, { doctorProfile: true }),
      };
    }

    if (identity.role === roles.staff) {
      const grants = await gateway('ancillaryGrants', serviceGrants, {
        bearer,
      });

      return {
        access: resolveWorkspaces(identity.role, {
          ancillary: grants.length > 0,
        }),
      };
    }

    return { access: resolveWorkspaces(identity.role) };
  } catch (error) {
    if (error instanceof GatewayError) {
      return {
        access: resolveWorkspaces(identity.role),
        issue: error.status === 403 ? undefined : error.requestId,
      };
    }

    throw error;
  }
});
