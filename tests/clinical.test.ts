import assert from 'node:assert/strict';
import test from 'node:test';

import type { WorkItem } from '../src/features/clinical/contracts.ts';
import {
  canVerifyDraft,
  performanceAction,
  resumeState,
} from '../src/features/clinical/policy.ts';

test('a cancelled awaited order requires acknowledgment after other results arrive', () => {
  const awaited = {
    orderIds: ['cancelled', 'other'],
    pendingOrderIds: ['other'],
    cancelledOrderIds: ['cancelled'],
    readyToResume: false,
  };

  assert.equal(resumeState(awaited), 'waiting');
  assert.equal(resumeState({ ...awaited, pendingOrderIds: [] }), 'acknowledge');
  assert.equal(
    resumeState({
      ...awaited,
      pendingOrderIds: [],
      cancelledOrderIds: [],
      readyToResume: true,
    }),
    'ready',
  );
});

test('physical work begun before departure can be completed only by its performer', () => {
  const work: WorkItem = {
    clinicalRequest: 'Synthetic',
    order: {
      id: 'order',
      service: { id: 'service', code: 'LAB', name: 'Lab', kind: 'lab' },
      stage: 'authorized',
      required: true,
      priceVnd: 100,
    },
    operator: { assignedPerformer: false, roomDeparted: false },
  };
  const claimed: WorkItem = {
    ...work,
    order: { ...work.order, stage: 'in_progress' },
    operator: { assignedPerformer: true, roomDeparted: true },
  };
  const started: WorkItem = {
    ...claimed,
    order: { ...claimed.order, stage: 'work_started' },
  };

  assert.equal(performanceAction(work), 'start');
  assert.equal(performanceAction(claimed), undefined);
  assert.equal(performanceAction(started), 'performance');
  assert.equal(
    performanceAction({
      ...started,
      operator: { assignedPerformer: false, roomDeparted: true },
    }),
    undefined,
  );
});

test('a verification grant still requires a separate draft author', () => {
  assert.equal(canVerifyDraft(false, 'staff', 'author'), false);
  assert.equal(canVerifyDraft(true, 'staff', 'staff'), false);
  assert.equal(canVerifyDraft(true, 'staff', 'author'), true);
});
