'use server';

import { createHash } from 'node:crypto';
import { z } from 'zod';

import { gateway, outpatientRoutes as routes } from '@/server/gateway';

import { authorized, collectPages } from './access';
import {
  cashierVisit,
  id,
  method,
  mrn,
  paidVisit,
  quoteToken,
  visit,
} from './contracts';

import {
  settlementCommand,
  settlementOutcome,
  settlementReview,
} from './settlement-contracts';

const lookup = z.object({
  items: z.array(cashierVisit),
  nextCursor: id.nullish(),
});

export async function findCashierVisits(
  input: unknown,
  scope: unknown = 'open',
) {
  return authorized('payments', (bearer) => {
    const medicalRecordNumber = mrn.parse(input);
    const settled = z.enum(['open', 'settled']).parse(scope) === 'settled';

    return collectPages((after?: string) =>
      gateway(routes.cashierLookup, lookup, {
        bearer,
        body: { medicalRecordNumber, after },
        query: settled ? new URLSearchParams({ settled: 'true' }) : undefined,
      }),
    );
  });
}

export async function reviewExaminationPayment(input: unknown) {
  return authorized('payments', (bearer) =>
    gateway(routes.visit(id.parse(input)), visit, { bearer }),
  );
}

export async function confirmExaminationPayment(input: unknown) {
  return authorized('payments', (bearer, actor) => {
    const { visitId, ...body } = z
      .object({ visitId: id, quoteToken, method })
      .parse(input);

    // Use the reviewed payload for the key so the same cashier can safely
    // replay a submission after a lost response or a page reload.
    const idempotencyKey = createHash('sha256')
      .update(JSON.stringify([actor, visitId, body.quoteToken, body.method]))
      .digest('hex');

    return gateway(routes.payment(visitId), paidVisit, {
      bearer,
      body,
      idempotencyKey,
    });
  });
}

export async function reviewSettlement(input: unknown) {
  return authorized('payments', (bearer) =>
    gateway(routes.settlementReview(id.parse(input)), settlementReview, {
      bearer,
    }),
  );
}

export async function confirmSettlement(input: unknown) {
  return authorized('payments', (bearer) => {
    const { visitId, ...body } = settlementCommand.parse(input);

    return gateway(routes.settlement(visitId), settlementOutcome, {
      bearer,
      body,
    });
  });
}
