import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  mrn,
  paymentMethod,
  visit,
} from '../src/features/outpatient/contracts.ts';

const id = '20000000-0000-4000-8000-000000000011';

const room = {
  room: { id, code: 'DEMO', name: 'Demo' },
  examinationPriceVnd: 44000,
};

const base = { id, registrationDate: '2026-12-11', paymentCategory: 'SERVICE' };

test('an unpaid review presents the reviewed price and never exposes a room ticket', () => {
  const review = visit.parse({
    ...base,
    intakeStatus: 'awaiting_payment',
    quote: {
      rateId: id,
      unitPriceVnd: 44000,
      amountVnd: 88000,
      token: 'a'.repeat(64),
    },
    rooms: [{ ...room, ticketNumber: null }, room],
  });

  assert.equal(review.intakeStatus, 'awaiting_payment');
  assert.equal(review.rooms.length, 2);
  assert.equal('ticketNumber' in review.rooms[0], false);
});

test('a paid review requires a confirmed transaction and issued numbers', () => {
  const receipt = {
    ...base,
    intakeStatus: 'paid',
    payment: {
      id,
      amountVnd: 44000,
      method: 'CASH',
      postedAt: '2026-12-11T01:00:00Z',
    },
    rooms: [
      {
        ...room,
        ticketId: id,
        ticketNumber: 3,
        ticketStatus: 'waiting',
        ticketDate: '2026-12-11',
      },
    ],
  };

  assert.equal(visit.parse(receipt).intakeStatus, 'paid');
  assert.equal(visit.safeParse({ ...receipt, rooms: [room] }).success, false);
  assert.equal(visit.safeParse({ ...receipt, payment: null }).success, false);
});

test('cashier lookup preserves the case and leading zeroes of an exact MRN', () => {
  assert.equal(mrn.parse('  000-AbC  '), '000-AbC');
  assert.equal(mrn.safeParse('').success, false);
  assert.equal(mrn.safeParse('x'.repeat(41)).success, false);
});

test('the examination total determines the supported tender', () => {
  assert.equal(paymentMethod(0), 'NO_AMOUNT_DUE');
  assert.equal(paymentMethod(44000), 'CASH');
});
