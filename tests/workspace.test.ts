import assert from 'node:assert/strict';
import test from 'node:test';

import {
  defaultDestination,
  findWorkspace,
  resolveWorkspaces,
  roles,
} from '../src/features/workspaces/policy.ts';

test('basic and patient roles land on the shared account page', () => {
  for (const role of [roles.user, roles.patient]) {
    const access = resolveWorkspaces(role, {
      doctorProfile: true,
      ancillary: true,
    });

    assert.equal(defaultDestination(access), '/account');
    assert.equal(findWorkspace(access, 'patient'), undefined);
  }
});

test('staff defaults to reception and ancillary is independently granted', () => {
  assert.deepEqual(resolveWorkspaces(roles.staff), [
    { id: 'reception', sections: ['intake'] },
  ]);

  const access = resolveWorkspaces(roles.staff, { ancillary: true });

  assert.equal(defaultDestination(access), '/workspaces/reception');
  assert.equal(findWorkspace(access, 'ancillary')?.id, 'ancillary');

  for (const id of ['doctor', 'cashier', 'pharmacy', 'admin', 'unknown']) {
    assert.equal(findWorkspace(access, id), undefined);
  }
});

test('doctor requires a linked profile and ADMIN permissions have no inheritance', () => {
  assert.deepEqual(resolveWorkspaces(roles.doctor), []);
  assert.equal(
    defaultDestination(
      resolveWorkspaces(roles.doctor, { doctorProfile: true }),
    ),
    '/workspaces/doctor',
  );

  const admin = resolveWorkspaces(roles.admin, {
    doctorProfile: true,
    ancillary: true,
  });

  assert.equal(defaultDestination(admin), '/workspaces/admin');
  assert.equal(findWorkspace(admin, 'reception'), undefined);
  assert.equal(findWorkspace(admin, 'doctor'), undefined);
});
