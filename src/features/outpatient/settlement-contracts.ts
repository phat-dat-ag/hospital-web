import { z } from 'zod';

import { id, instant, progress, quoteToken } from './contracts.ts';

const breakdown = z.object({
  examinationPaidVnd: z.int().nonnegative(),
  examinationRefundVnd: z.int().nonnegative(),
  ancillaryPatientChargesVnd: z.int().nonnegative(),
  bhytCoveredVnd: z.int().nonnegative(),
  ancillaryDepositsVnd: z.int().nonnegative(),
  balanceVnd: z.int(),
  allocations: z.array(
    z.object({
      encounterId: id,
      roomId: id,
      status: progress.shape.status,
      collectedVnd: z.int().nonnegative(),
      refundableVnd: z.int().nonnegative(),
    }),
  ),
});

const closureType = z.enum(['clinical', 'administrative']);

export const settlementOutcome = z.object({
  visitId: id,
  settledAt: instant,
  closureType,
  administrativeReason: z.string().nullish(),
  movementId: id.nullish(),
  movementKind: z
    .enum(['settlement_collection', 'settlement_refund'])
    .nullish(),
  breakdown,
});

export const settlementReview = z.object({
  visitId: id,
  status: z.enum([
    'awaiting_clinical_signature',
    'blocked',
    'ready_for_settlement',
    'settled',
  ]),
  closureType,
  responsibleEncounterId: id.nullish(),
  responsibleDoctorId: id.nullish(),
  reviewToken: quoteToken.nullish(),
  movementConfirmationRequired: z.boolean(),
  blockers: z.array(
    z.object({
      code: z.string(),
      resourceId: id.nullish(),
      action: z.string().nullish(),
    }),
  ),
  breakdown,
  settlement: settlementOutcome.nullish(),
});

export const settlementCommand = z.object({
  visitId: id,
  requestId: id,
  reviewToken: quoteToken,
  administrativeReason: z.string().trim().min(1).max(500).optional(),
  movementConfirmed: z.literal(true).optional(),
});

export type SettlementReview = z.infer<typeof settlementReview>;

export type SettlementCommand = z.infer<typeof settlementCommand>;
