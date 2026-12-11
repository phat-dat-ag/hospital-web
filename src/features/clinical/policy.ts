import type { Assignment, WorkItem } from './contracts';

export function resumeState(
  awaited: NonNullable<Assignment['awaitedResults']>,
) {
  if (awaited.readyToResume) {
    return 'ready';
  }

  if (!awaited.pendingOrderIds.length && awaited.cancelledOrderIds.length) {
    return 'acknowledge';
  }

  return 'waiting';
}

export function performanceAction({ order, operator }: WorkItem) {
  if (!operator) {
    return undefined;
  }

  if (order.stage === 'authorized' && !operator.roomDeparted) {
    return 'start';
  }

  if (
    order.stage === 'in_progress' &&
    operator.assignedPerformer &&
    !operator.roomDeparted
  ) {
    return 'work-start';
  }

  if (order.stage === 'work_started' && operator.assignedPerformer) {
    return 'performance';
  }

  return undefined;
}

export function canVerifyDraft(
  canVerify: boolean,
  caller: string,
  reporter: string,
) {
  return canVerify && caller !== reporter;
}
