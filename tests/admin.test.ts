import assert from 'node:assert/strict';
import { test } from 'node:test';

import { command, search } from '../src/features/admin/contracts.ts';

const scopeId = '50000000-0000-4000-8000-000000000001';
const assignmentId = '50000000-0000-4000-8000-000000000002';

test('role changes keep the reviewed role and exclude administrator elevation', () => {
  const update = { type: 'role', role: 3, expectedRole: 1 };

  assert.deepEqual(command.parse(update), update);
  assert.equal(command.safeParse({ ...update, role: 5 }).success, false);
  assert.equal(
    command.safeParse({ ...update, expectedRole: 5 }).success,
    false,
  );
});

test('room grants require a scope and verifier changes keep the existing assignment ID', () => {
  assert.equal(
    command.safeParse({ type: 'grant', grant: { kind: 'ROOM' } }).success,
    false,
  );

  const update = {
    type: 'grant',
    grant: {
      kind: 'ANCILLARY',
      scopeId,
      canVerify: false,
      expectedAssignmentId: assignmentId,
    },
  };

  assert.deepEqual(command.parse(update), update);
});

test('inactive account search preserves its status with an explicit search field', () => {
  const query = {
    page: 0,
    isActivated: false,
    field: 'emailPattern',
    text: ' employee ',
  };

  assert.deepEqual(search.parse(query), { ...query, text: 'employee' });
  assert.equal(search.safeParse({ ...query, field: 'role' }).success, false);
});
