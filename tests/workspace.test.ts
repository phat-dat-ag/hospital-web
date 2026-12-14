import assert from 'node:assert/strict';
import test from 'node:test';

import {
  defaultDestination,
  findWorkspace,
  resolveWorkspaces,
  roles,
} from '../src/features/workspaces/policy.ts';

test('basic accounts and patients without a chart grant land on Account', () => {
  for (const role of [roles.user, roles.patient]) {
    const access = resolveWorkspaces(role, {
      doctorProfile: true,
      ancillary: true,
    });

    assert.equal(defaultDestination(access), '/account');
    assert.equal(findWorkspace(access, 'patient'), undefined);
  }
});

test('only a linked patient can land on or open the Patient Portal', () => {
  const patient = resolveWorkspaces(roles.patient, { patientProfile: true });

  assert.equal(defaultDestination(patient), '/workspaces/patient');
  assert.deepEqual(findWorkspace(patient, 'patient')?.sections, [
    'profile',
    'history',
  ]);

  for (const role of [roles.user, roles.staff, roles.doctor, roles.admin]) {
    assert.equal(
      findWorkspace(
        resolveWorkspaces(role, { patientProfile: true }),
        'patient',
      ),
      undefined,
    );
  }
});

test('room coordination requires a room grant within the reception workspace', () => {
  assert.deepEqual(resolveWorkspaces(roles.staff), [
    { id: 'reception', sections: ['intake'] },
  ]);

  const access = resolveWorkspaces(roles.staff, { roomCoordination: true });

  assert.equal(defaultDestination(access), '/workspaces/reception');
  assert.deepEqual(findWorkspace(access, 'reception')?.sections, [
    'intake',
    'rooms',
  ]);

  for (const id of [
    'doctor',
    'cashier',
    'pharmacy',
    'ancillary',
    'admin',
    'rooms',
    'unknown',
  ]) {
    assert.equal(findWorkspace(access, id), undefined);
  }
});

test('a specialized workspace requires its own grant and takes precedence over reception', () => {
  for (const id of ['cashier', 'pharmacy', 'ancillary'] as const) {
    const access = resolveWorkspaces(roles.staff, { [id]: true });

    assert.deepEqual(
      access.map((workspace) => workspace.id),
      ['reception', id],
    );
    assert.equal(defaultDestination(access), '/workspaces/' + id);
  }
});

test('multiple grants use cashier, pharmacy, ancillary priority', () => {
  assert.equal(
    defaultDestination(
      resolveWorkspaces(roles.staff, {
        cashier: true,
        pharmacy: true,
        ancillary: true,
      }),
    ),
    '/workspaces/cashier',
  );
  assert.equal(
    defaultDestination(
      resolveWorkspaces(roles.staff, {
        pharmacy: true,
        ancillary: true,
      }),
    ),
    '/workspaces/pharmacy',
  );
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
    roomCoordination: true,
    cashier: true,
    pharmacy: true,
    ancillary: true,
  });

  assert.equal(defaultDestination(admin), '/workspaces/admin');
  assert.equal(findWorkspace(admin, 'reception'), undefined);
  assert.equal(findWorkspace(admin, 'doctor'), undefined);
});
