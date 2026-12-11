'use client';

import { useState } from 'react';

import { encounterLabels } from '@/features/outpatient/contracts';
import { WorkNotice } from '@/features/outpatient/work-controls';

import {
  ClinicalSection,
  CommandForm,
  Narrative,
  RefreshButton,
  useClinicalRead,
  value,
} from './controls';
import {
  readFinalization,
  readSignedConclusion,
  signFinalization,
} from './doctor-actions';
import { ResultValue } from './doctor-orders';

type SignedConclusion = NonNullable<
  Awaited<ReturnType<typeof readSignedConclusion>>['data']
>;
type VisitReview = NonNullable<
  Awaited<ReturnType<typeof readFinalization>>['data']
>;
type Evidence = VisitReview['evidence'];

const blockerLabels: Record<string, string> = {
  ROOM_UNRESOLVED: 'Phòng khám còn mở.',
  RESPONSIBLE_ROOM_UNDETERMINED: 'Chưa xác định phòng chịu trách nhiệm ký.',
  RESPONSIBLE_DOCTOR_UNASSIGNED:
    'Phòng chịu trách nhiệm chưa có bác sĩ được phân công.',
  RESPONSIBLE_DOCTOR_UNAVAILABLE:
    'Bác sĩ chịu trách nhiệm hiện chưa đủ điều kiện ký.',
  ANCILLARY_RESULTS_PENDING: 'Còn chỉ định cận lâm sàng cần xử lý.',
  ANCILLARY_CORRECTION_PENDING: 'Còn bản hiệu chỉnh kết quả chờ xác minh.',
  PRESCRIPTION_DRAFT_PENDING: 'Còn đơn thuốc nháp.',
  NO_COMPLETED_ROOM:
    'Chưa có phòng hoàn tất hoặc ghi nhận người bệnh rời đi sau khi bắt đầu khám.',
};

const actionLabels: Record<string, string> = {
  perform_or_cancel: 'Thực hiện dịch vụ hoặc hủy trước khi bắt đầu.',
  record_refusal_and_cancel: 'Ghi lý do từ chối và hủy chỉ định.',
  complete_performance: 'Hoàn tất dịch vụ đã bắt đầu.',
  record_or_verify_result: 'Nhập hoặc xác minh kết quả.',
  verify_result: 'Xác minh kết quả.',
};

function Outcome({ outcome }: { outcome?: VisitReview['clinicalOutcome'] }) {
  return (
    outcome && (
      <p className="font-semibold">
        {outcome === 'incomplete_care'
          ? 'Chăm sóc chưa hoàn tất do người bệnh rời đi'
          : 'Đã hoàn tất chăm sóc'}
      </p>
    )
  );
}

function ReviewEvidence({ evidence }: { evidence: Evidence }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {evidence.rooms.map((room) => {
        const clinical = evidence.clinical?.find(
          (entry) => entry.encounterId === room.encounterId,
        );

        return (
          <li
            key={room.encounterId}
            className="rounded-lg border border-line p-3"
          >
            <strong>
              {room.roomName} ·{' '}
              {room.status === 'left_during_care'
                ? 'Rời đi sau khi bắt đầu khám'
                : encounterLabels[room.status]}
            </strong>
            {room.skipReason && <p>Lý do bỏ qua: {room.skipReason}</p>}
            {room.departureReason && (
              <p>Lý do rời đi: {room.departureReason}</p>
            )}
            {room.departureNote && (
              <p className="whitespace-pre-wrap wrap-anywhere">
                {room.departureNote}
              </p>
            )}

            {clinical && (
              <>
                <p className="whitespace-pre-wrap wrap-anywhere">
                  Kết luận phòng: {clinical.conclusion ?? 'Chưa ghi nhận'}
                </p>
                <p>
                  {clinical.signedNoteIds.length} ghi chú đã ký ·{' '}
                  {clinical.activeDiagnosisIds.length} chẩn đoán đang hiệu lực
                </p>
                {!!clinical.prescriptions.length && (
                  <ul>
                    {clinical.prescriptions.map((prescription) => (
                      <li key={prescription.id}>
                        Đơn {prescription.number} ·{' '}
                        {prescription.items
                          .map(({ medication }) => medication.genericName)
                          .join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
                {!!clinical.verifiedResults.length && (
                  <ul>
                    {clinical.verifiedResults.map((result) => (
                      <li key={result.id}>
                        Chỉ định <code>{result.orderId}</code> · Phiên bản{' '}
                        {result.revision} · <ResultValue values={result} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Finalization({
  visitId,
  doctorId,
}: {
  visitId: string;
  doctorId?: string | null;
}) {
  const view = useClinicalRead(() => readFinalization(visitId));
  const signed = useClinicalRead(() => readSignedConclusion(visitId));
  const [committed, setCommitted] = useState<SignedConclusion>();
  const review = view.data;
  const result = committed ?? signed.data;
  const responsibleRoom = review?.evidence.rooms.find(
    (room) => room.encounterId === review.responsibleEncounterId,
  );

  return (
    <ClinicalSection title="Kết luận chung của lượt khám">
      {!result && (
        <RefreshButton load={view.load} pending={view.pending}>
          Rà soát trước khi ký
        </RefreshButton>
      )}
      <WorkNotice
        error={view.error ?? signed.error}
        pending={view.pending || signed.pending}
      />

      {result ? (
        <div className="grid gap-2">
          <p className="font-semibold">Đã ký kết luận chung</p>
          <Outcome outcome={result.clinicalOutcome} />
          <p className="whitespace-pre-wrap wrap-anywhere">
            {result.conclusion}
          </p>
          <time dateTime={result.signedAt}>
            {new Date(result.signedAt).toLocaleString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
            })}
          </time>
          <ReviewEvidence evidence={result.evidence} />
          <p>Chuyển lượt khám sang thu ngân để xử lý quyết toán.</p>
        </div>
      ) : (
        review && (
          <>
            <Outcome outcome={review.clinicalOutcome} />
            <p>
              {responsibleRoom
                ? 'Phòng chịu trách nhiệm ký: ' +
                  responsibleRoom.roomName +
                  (review.responsibleDoctorId === doctorId
                    ? ' · Bạn là bác sĩ được phân công.'
                    : ' · Bác sĩ được phân công tại phòng này.')
                : 'Chưa xác định phòng chịu trách nhiệm ký.'}
            </p>
            <ReviewEvidence evidence={review.evidence} />

            {!!review.blockers.length && (
              <ul className="wrap-anywhere">
                {review.blockers.map(({ code, resourceId, action }, index) => (
                  <li key={code + (resourceId ?? index)}>
                    {Object.hasOwn(blockerLabels, code)
                      ? blockerLabels[code]
                      : code}
                    {action &&
                      ' ' +
                        (Object.hasOwn(actionLabels, action)
                          ? actionLabels[action]
                          : action)}
                    {resourceId && (
                      <>
                        {' '}
                        · <code>{resourceId}</code>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {review.finalized && (
              <>
                <p>
                  Lượt khám đã ký. Chuyển sang thu ngân để xử lý quyết toán.
                </p>
                {doctorId === review.responsibleDoctorId && (
                  <RefreshButton load={signed.load} pending={signed.pending}>
                    Đọc kết luận đã ký
                  </RefreshButton>
                )}
              </>
            )}

            {review.canFinalize && review.reviewToken && (
              <CommandForm
                label="Ký kết luận chung"
                replayable
                prepare={(form) => {
                  const body = {
                    requestId: crypto.randomUUID(),
                    reviewToken: review.reviewToken,
                    conclusion: value(form, 'conclusion'),
                  };

                  return () => signFinalization(visitId, body);
                }}
                onSuccess={setCommitted}
              >
                <Narrative
                  label="Nội dung kết luận chung"
                  name="conclusion"
                  limit={8000}
                />
              </CommandForm>
            )}
          </>
        )
      )}
    </ClinicalSection>
  );
}
