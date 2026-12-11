import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  settlementCommand,
  settlementReview,
} from '../src/features/outpatient/settlement-contracts.ts';

const visitId = '20000000-0000-4000-8000-000000000011';
const requestId = '20000000-0000-4000-8000-000000000012';
const reviewToken = 'a'.repeat(64);

test('the settlement command preserves explicit movement confirmation and the reviewed identifiers', () => {
  const command = { visitId, requestId, reviewToken };

  assert.deepEqual(settlementCommand.parse(command), command);
  assert.deepEqual(
    settlementCommand.parse({ ...command, movementConfirmed: true }),
    { ...command, movementConfirmed: true },
  );
  assert.equal(
    settlementCommand.safeParse({ ...command, movementConfirmed: false })
      .success,
    false,
  );
  assert.equal(
    settlementCommand.safeParse({ ...command, reviewToken: 'invalid' }).success,
    false,
  );
});

test('settlement review preserves the original allocation, signed balance and operational blocker', () => {
  const breakdown = {
    examinationPaidVnd: 88000,
    examinationRefundVnd: 44000,
    ancillaryPatientChargesVnd: 10000,
    bhytCoveredVnd: 5000,
    ancillaryDepositsVnd: 0,
    balanceVnd: -34000,
    allocations: [
      {
        encounterId: visitId,
        roomId: requestId,
        status: 'skipped',
        collectedVnd: 44000,
        refundableVnd: 44000,
      },
    ],
  };

  const blocker = {
    code: 'ANCILLARY_RESULTS_PENDING',
    resourceId: null,
    action: 'verify_result',
  };

  const review = settlementReview.parse({
    visitId,
    status: 'awaiting_clinical_signature',
    closureType: 'clinical',
    reviewToken: null,
    movementConfirmationRequired: false,
    breakdown,
    blockers: [blocker],
  });

  assert.deepEqual(review.breakdown, breakdown);
  assert.deepEqual(review.blockers, [blocker]);
  assert.equal(review.reviewToken, null);
});
