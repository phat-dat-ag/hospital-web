import type { Assignment, WorkItem } from './contracts';

export const ancillaryDispositionLabels: Record<string, string> = {
  perform_or_cancel: 'Thực hiện dịch vụ hoặc hủy trước khi bắt đầu.',
  record_refusal_and_cancel: 'Ghi lý do từ chối và hủy chỉ định.',
  complete_performance: 'Hoàn tất dịch vụ đã bắt đầu.',
  record_or_verify_result: 'Nhập hoặc xác minh kết quả.',
  verify_result: 'Xác minh kết quả.',
};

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
