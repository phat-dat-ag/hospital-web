'use server';

import { z } from 'zod';

import { authorized, collectPages } from '@/features/outpatient/access';
import { adminRoutes as routes, gateway } from '@/server/gateway';

import { accountList } from './api';
import {
  access,
  account,
  command,
  optionKind,
  scope,
  search,
} from './contracts';

const accountResponse = z.object({ user: account });
const optionsPage = z.object({
  items: z.array(scope),
  nextCursor: z.uuid().nullish(),
});

export async function findAccounts(input: unknown) {
  return authorized('accounts', (bearer) =>
    accountList(bearer, search.parse(input)),
  );
}

export async function readAccount(input: unknown) {
  return authorized('accounts', async (bearer) => {
    const result = await gateway(
      routes.account(z.uuid().parse(input)),
      accountResponse,
      { bearer },
    );

    return result.user;
  });
}

export async function readOperationalAccess(input: unknown) {
  return authorized('accounts', (bearer) =>
    gateway(routes.access(z.uuid().parse(input)), access, { bearer }),
  );
}

export async function listAccessOptions(input: unknown) {
  return authorized('accounts', (bearer) => {
    const kind = optionKind.parse(input);

    return collectPages((after?: string) => {
      const query = new URLSearchParams({ kind });

      if (after) {
        query.set('after', after);
      }

      return gateway(routes.options, optionsPage, { bearer, query });
    });
  });
}

export async function applyAccountChange(inputId: unknown, input: unknown) {
  return authorized('accounts', async (bearer) => {
    const id = z.uuid().parse(inputId);
    const change = command.parse(input);

    switch (change.type) {
      case 'activation':
        await gateway(routes.activation(id), z.nullish(z.never()), {
          bearer,
          body: { isActivated: change.isActivated },
        });
        break;
      case 'role':
        await gateway(routes.role(id), accountResponse, {
          bearer,
          body: { role: change.role, expectedRole: change.expectedRole },
        });
        break;
      case 'grant':
        await gateway(routes.grant(id), access, { bearer, body: change.grant });
        break;
      case 'revoke':
        await gateway(routes.revoke(id, change.assignmentId), access, {
          bearer,
        });
        break;
      case 'link':
        await gateway(routes.link(id), access, {
          bearer,
          body: { doctorId: change.doctorId },
        });
        break;
    }

    return true;
  });
}
