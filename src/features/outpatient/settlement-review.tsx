'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';
import { ancillaryDispositionLabels } from '@/features/clinical/policy';

import { confirmSettlement, reviewSettlement } from './cashier-actions';
import {
  encounterLabels,
  money,
  type CashierVisit,
  type Visit,
} from './contracts';
import type {
  SettlementCommand,
  SettlementReview,
} from './settlement-contracts';
import {
  fieldStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from './work-controls';

const blockerLabels: Record<string, string> = {
  CLINICAL_SIGNATURE_REQUIRED:
    'Cần chữ ký kết luận chung. Hãy liên hệ bác sĩ chịu trách nhiệm.',
  ROOM_UNRESOLVED: 'Hãy liên hệ phòng khám để hoàn tất xử lý lượt tại phòng.',
  RESPONSIBLE_ROOM_UNDETERMINED:
    'Hãy liên hệ điều phối để xác định phòng chịu trách nhiệm ký.',
  RESPONSIBLE_DOCTOR_UNASSIGNED:
    'Hãy liên hệ điều phối để kiểm tra phân công bác sĩ.',
  RESPONSIBLE_DOCTOR_UNAVAILABLE:
    'Bác sĩ chịu trách nhiệm chưa đủ điều kiện ký. Hãy liên hệ điều phối.',
  ANCILLARY_WORK_UNRESOLVED:
    'Còn công việc cận lâm sàng. Hãy liên hệ dịch vụ để hoàn tất hoặc xử lý chỉ định.',
  ANCILLARY_RESULTS_PENDING:
    'Hãy liên hệ dịch vụ cận lâm sàng để hoàn tất hoặc xác minh kết quả.',
  ANCILLARY_CORRECTION_PENDING:
    'Cần xác minh bản hiệu chỉnh kết quả cận lâm sàng.',
  PRESCRIPTION_DRAFT_PENDING: 'Hãy đề nghị bác sĩ xử lý đơn thuốc nháp.',
  NO_COMPLETED_ROOM:
    'Hãy đối chiếu trạng thái các phòng với bộ phận điều phối.',
  POST_CARE_DISPOSITION_REQUIRED:
    'Cần ghi nhận kết quả xử lý sau khi đã bắt đầu khám.',
  EXAMINATION_ALLOCATIONS_INCOMPLETE:
    'Hãy liên hệ bộ phận tài chính để đối chiếu phân bổ tiền khám.',
  SETTLEMENT_AMOUNT_OUT_OF_RANGE:
    'Số tiền vượt giới hạn quyết toán. Hãy liên hệ bộ phận tài chính.',
};

type Props = {
  visit: CashierVisit;
  initial: SettlementReview;
  rooms: Visit['rooms'];
  onLockChange: (locked: boolean) => void;
};

export function SettlementReviewPanel({
  visit,
  initial,
  rooms,
  onLockChange,
}: Props) {
  const [review, setReview] = useState(initial);
  const [reason, setReason] = useState('');
  const [movementConfirmed, setMovementConfirmed] = useState(false);
  const [attempt, setAttempt] = useState<SettlementCommand>();
  const [needsReview, setNeedsReview] = useState(false);
  const { error, pending, run, setError } = useWorkRequest();

  const outcome = review.settlement;
  const breakdown = outcome?.breakdown ?? review.breakdown;
  const { balanceVnd } = breakdown;
  const ready = review.status === 'ready_for_settlement' && !needsReview;
  const administrative = review.closureType === 'administrative';
  const direction = balanceVnd > 0 ? 'Cần thu thêm' : 'Cần hoàn tiền';
  const actualMovement = balanceVnd > 0 ? 'Đã thực thu' : 'Đã thực hoàn';

  function clearAttempt() {
    setAttempt(undefined);
    onLockChange(false);
  }

  async function refresh() {
    setMovementConfirmed(false);
    setNeedsReview(true);

    const result = await reviewSettlement(visit.visitId);

    if (result.error) {
      return setError(result.error);
    }

    setReview(result.data);
    setNeedsReview(false);

    if (result.data.settlement) {
      clearAttempt();
    } else if (attempt) {
      setError({
        message:
          'Chưa có quyết toán ghi nhận. Hãy gửi lại đúng yêu cầu trước khi giao nhận thêm tiền.',
      });
    }
  }

  function confirm(command: SettlementCommand) {
    run(async () => {
      setAttempt(command);
      onLockChange(true);

      const result = await confirmSettlement(command);

      if (result.error) {
        if (result.error.uncertain) {
          return setError(result.error);
        }

        // A denied replay cannot resolve a previous uncertain confirmation.
        if (
          attempt &&
          !result.error.code?.startsWith('OUTPATIENT_SETTLEMENT_')
        ) {
          return setError(result.error);
        }

        clearAttempt();
        await refresh();
        return setError(result.error);
      }

      setReview({ ...review, status: 'settled', settlement: result.data });
      clearAttempt();
    });
  }

  function roomName(roomId: string) {
    const room = rooms.find(({ room }) => room.id === roomId)?.room;

    return room ? `${room.code} · ${room.name}` : roomId;
  }

  const responsible = breakdown.allocations.find(
    ({ encounterId }) => encounterId === review.responsibleEncounterId,
  );

  const amounts = [
    ['Tiền khám đã thanh toán', breakdown.examinationPaidVnd],
    ['Tiền khám được hoàn', breakdown.examinationRefundVnd],
    ['Phần cận lâm sàng người bệnh trả', breakdown.ancillaryPatientChargesVnd],
    ['BHYT chi trả', breakdown.bhytCoveredVnd],
    ['Tạm ứng cận lâm sàng đã nhận', breakdown.ancillaryDepositsVnd],
  ] as const;

  return (
    <section className={notice} aria-labelledby="settlement-heading">
      <h3 id="settlement-heading">
        Quyết toán lượt {visit.receptionNumber} · {visit.registrationDate}
      </h3>

      <p>
        {administrative
          ? 'Đóng lượt theo thủ tục hành chính'
          : 'Quyết toán theo kết luận khám'}
      </p>

      <dl className="grid gap-2">
        {amounts.map(([label, amount]) => (
          <div className="flex flex-wrap justify-between gap-2" key={label}>
            <dt>{label}</dt>
            <dd className="m-0 font-semibold">{money(amount)}</dd>
          </div>
        ))}
      </dl>

      <ul
        aria-label="Phân bổ tiền khám theo phòng"
        className="grid gap-1 wrap-anywhere"
      >
        {breakdown.allocations.map((entry) => (
          <li key={entry.encounterId}>
            {roomName(entry.roomId)} · {encounterLabels[entry.status]} · Đã thu{' '}
            {money(entry.collectedVnd)} · Hoàn {money(entry.refundableVnd)}
          </li>
        ))}
      </ul>

      <p className="font-semibold">
        {balanceVnd === 0
          ? 'Số dư quyết toán'
          : outcome
            ? actualMovement
            : direction}{' '}
        {money(Math.abs(balanceVnd))}
      </p>

      {!!review.blockers.length && (
        <div className="wrap-anywhere">
          <h4>Cần xử lý trước khi quyết toán</h4>

          <ul>
            {review.blockers.map(({ code, resourceId, action }, index) => (
              <li key={`${code}-${resourceId}-${index}`}>
                {Object.hasOwn(blockerLabels, code)
                  ? blockerLabels[code]
                  : 'Hãy liên hệ bộ phận phụ trách để kiểm tra điều kiện quyết toán.'}
                {action &&
                  Object.hasOwn(ancillaryDispositionLabels, action) &&
                  ` ${ancillaryDispositionLabels[action]}`}
                {resourceId && ` · Mã tham chiếu ${resourceId}`}
              </li>
            ))}
          </ul>

          {review.responsibleEncounterId && (
            <p>
              Phòng chịu trách nhiệm ký{' '}
              {responsible
                ? roomName(responsible.roomId)
                : review.responsibleEncounterId}
            </p>
          )}

          {review.responsibleDoctorId && (
            <p>Mã bác sĩ chịu trách nhiệm {review.responsibleDoctorId}</p>
          )}
        </div>
      )}

      {outcome && (
        <div role="status" className="wrap-anywhere">
          <h4>Đã quyết toán</h4>

          <p>
            {new Date(outcome.settledAt).toLocaleString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
            })}
          </p>

          {outcome.movementId && <p>Mã giao dịch {outcome.movementId}</p>}

          {outcome.administrativeReason && (
            <p>Lý do đóng lượt {outcome.administrativeReason}</p>
          )}
        </div>
      )}

      {ready && review.reviewToken && !attempt && (
        <form
          className="grid justify-items-start gap-3"
          onSubmit={(event) => {
            event.preventDefault();

            if (
              !review.reviewToken ||
              (review.movementConfirmationRequired && !movementConfirmed)
            ) {
              return;
            }

            confirm({
              visitId: visit.visitId,
              requestId: crypto.randomUUID(),
              reviewToken: review.reviewToken,
              ...(administrative && { administrativeReason: reason.trim() }),
              ...(review.movementConfirmationRequired && {
                movementConfirmed: true,
              }),
            });
          }}
        >
          {administrative && (
            <label className={fieldStyle}>
              Lý do đóng lượt
              <textarea
                className={inputStyle}
                required
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
          )}

          {review.movementConfirmationRequired && (
            <label>
              <input
                type="checkbox"
                checked={movementConfirmed}
                onChange={(event) => setMovementConfirmed(event.target.checked)}
              />{' '}
              {actualMovement} {money(Math.abs(balanceVnd))}
            </label>
          )}

          <button
            className={buttonStyles.primary}
            disabled={
              pending ||
              (administrative && !reason.trim()) ||
              (review.movementConfirmationRequired && !movementConfirmed)
            }
          >
            Xác nhận quyết toán
          </button>
        </form>
      )}

      {attempt && (
        <div>
          <p>
            Chưa rõ kết quả. Hãy kiểm tra quyết toán hoặc gửi lại yêu cầu cũ
            trước khi giao nhận thêm tiền.
          </p>

          <button
            className={buttonStyles.primary}
            type="button"
            disabled={pending}
            onClick={() => confirm(attempt)}
          >
            Gửi lại yêu cầu quyết toán
          </button>
        </div>
      )}

      <button
        className={'mt-3 ' + buttonStyles.secondary}
        type="button"
        disabled={pending}
        onClick={() => run(refresh)}
      >
        {attempt || outcome ? 'Kiểm tra quyết toán' : 'Tải lại quyết toán'}
      </button>

      <WorkNotice error={error} pending={pending} />
    </section>
  );
}
