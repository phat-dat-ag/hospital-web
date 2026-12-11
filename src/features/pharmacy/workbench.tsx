'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';

import {
  fieldStyle,
  formStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from '@/features/outpatient/work-controls';

import {
  confirmPurchase,
  findPharmacyVisits,
  listPrescriptions,
  readReceipt,
  reviewPurchase,
} from './actions';

import type {
  Prescription,
  PurchaseCommand,
  PurchaseReview,
  SaleReceipt,
  SettledVisit,
} from './contracts';

import { itemLabel, QuoteDetails, ReceiptDetails } from './purchase-details';

const purchaseStatuses: Record<Prescription['purchaseStatus'], string> = {
  available: 'Có thể rà soát để mua',
  dispensed: 'Đã cấp thuốc',
  sale_pending: 'Giao dịch đang chờ xử lý',
};

export function PharmacyWorkbench() {
  const [matches, setMatches] = useState<SettledVisit[]>();
  const [selected, setSelected] = useState<SettledVisit>();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>();
  const [review, setReview] = useState<PurchaseReview>();
  const [receipt, setReceipt] = useState<SaleReceipt>();
  const [attempt, setAttempt] = useState<PurchaseCommand>();
  const { error, pending, run, setError } = useWorkRequest();
  const locked = pending || !!attempt;

  function clearVisit() {
    setSelected(undefined);
    setPrescriptions(undefined);
    setReview(undefined);
    setReceipt(undefined);
  }

  function openVisit(visit: SettledVisit) {
    run(async () => {
      clearVisit();
      setSelected(visit);

      const result = await listPrescriptions(visit.visitId);

      if (result.error) {
        return setError(result.error);
      }

      setPrescriptions(result.data);
    });
  }

  async function loadReview(visitId: string, prescriptionId: string) {
    setReceipt(undefined);
    setReview(undefined);

    const result = await reviewPurchase({ visitId, prescriptionId });

    if (result.error) {
      if (result.error.code === 'PHARMACY_ALREADY_DISPENSED') {
        await loadReceipt(visitId, prescriptionId);
        return;
      }

      return setError(result.error);
    }

    setReview(result.data);
  }

  function showReceipt(posted: SaleReceipt) {
    setReceipt(posted);
    setReview(undefined);
    setAttempt(undefined);

    setPrescriptions((previous) =>
      previous?.map((entry) =>
        entry.prescriptionId === posted.prescriptionId
          ? { ...entry, purchaseStatus: 'dispensed' }
          : entry,
      ),
    );
  }

  async function loadReceipt(visitId: string, prescriptionId: string) {
    const result = await readReceipt({ visitId, prescriptionId });

    if (result.error) {
      return setError(result.error);
    }

    showReceipt(result.data);
  }

  function confirm(command: PurchaseCommand) {
    run(async () => {
      setAttempt(command);

      const result = await confirmPurchase(command);

      if (!result.error) {
        showReceipt(result.data);
        return;
      }

      if (result.error.uncertain) {
        return setError(result.error);
      }

      const { visitId, prescriptionId } = command;
      const { code } = result.error;

      if (code === 'PHARMACY_ALREADY_DISPENSED') {
        await loadReceipt(visitId, prescriptionId);
        return;
      }

      const newReviewRequired =
        code === 'PHARMACY_REVIEW_STALE' ||
        code === 'PHARMACY_ITEMS_UNAVAILABLE';

      // Keep the command if a replay could not determine the original result.
      if (attempt && !newReviewRequired) {
        return setError(result.error);
      }

      setReview(undefined);
      setAttempt(undefined);

      if (newReviewRequired) {
        await loadReview(visitId, prescriptionId);
      }

      setError(result.error);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <form
        className={formStyle}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);

          run(async () => {
            setMatches(undefined);
            clearVisit();

            const result = await findPharmacyVisits(form.get('mrn'));

            if (result.error) {
              return setError(result.error);
            }

            setMatches(result.data);
          });
        }}
      >
        <label className={fieldStyle}>
          Mã người bệnh (MRN)
          <input
            className={inputStyle}
            name="mrn"
            maxLength={40}
            required
            autoComplete="off"
            disabled={locked}
          />
        </label>

        <button className={buttonStyles.primary} disabled={locked}>
          Tìm lượt đã quyết toán
        </button>
      </form>

      {matches?.length === 0 && (
        <p role="status">
          Không tìm thấy lượt đã quyết toán có đơn thuốc đã ký. Hãy đối chiếu
          MRN.
        </p>
      )}

      {!!matches?.length && (
        <ul
          aria-label="Lượt đã quyết toán"
          className="m-0 grid list-none gap-2 p-0"
        >
          {matches.map((visit) => (
            <li key={visit.visitId}>
              <button
                type="button"
                className={buttonStyles.secondary}
                disabled={locked}
                onClick={() => openVisit(visit)}
              >
                Xem đơn lượt {visit.receptionNumber} · {visit.registrationDate}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <section aria-labelledby="pharmacy-visit">
          <h3 id="pharmacy-visit">
            Đơn thuốc lượt {selected.receptionNumber} ·{' '}
            {selected.registrationDate}
          </h3>

          <p>
            Người bệnh có thể chọn mua từng đơn trọn vẹn hoặc kết thúc tại nhà
            thuốc.
          </p>

          {prescriptions?.length === 0 && (
            <p role="status">Lượt khám hiện không có đơn thuốc đã ký.</p>
          )}

          <ul className="m-0 grid grid-cols-1 list-none gap-3 p-0">
            {prescriptions?.map((entry) => (
              <li key={entry.prescriptionId} className={notice}>
                <h4>Đơn {entry.prescriptionNumber}</h4>

                <p>
                  {entry.roomCode} · {entry.roomName} ·{' '}
                  {purchaseStatuses[entry.purchaseStatus]}
                </p>

                <ul className="wrap-anywhere">
                  {entry.items.map((item) => (
                    <li key={item.itemId}>
                      {itemLabel(item)} ·{' '}
                      {item.quantity.toLocaleString('vi-VN')}{' '}
                      {item.quantityUnit}
                    </li>
                  ))}
                </ul>

                {entry.purchaseStatus === 'available' && (
                  <button
                    type="button"
                    className={buttonStyles.secondary}
                    disabled={locked}
                    onClick={() =>
                      run(() =>
                        loadReview(selected.visitId, entry.prescriptionId),
                      )
                    }
                  >
                    Rà soát mua trọn đơn
                  </button>
                )}

                {entry.purchaseStatus === 'dispensed' && (
                  <button
                    type="button"
                    className={buttonStyles.secondary}
                    disabled={locked}
                    onClick={() =>
                      run(() =>
                        loadReceipt(selected.visitId, entry.prescriptionId),
                      )
                    }
                  >
                    Xem biên nhận
                  </button>
                )}

                {entry.purchaseStatus === 'sale_pending' && (
                  <p>
                    Hãy liên hệ bộ phận phụ trách nhà thuốc để xử lý giao dịch.
                  </p>
                )}

                {review?.prescription.prescriptionId ===
                  entry.prescriptionId && (
                  <div>
                    <QuoteDetails review={review} />

                    {review.canPurchase && review.reviewToken && !attempt && (
                      <button
                        type="button"
                        className={buttonStyles.primary}
                        disabled={pending}
                        onClick={() => {
                          if (!review.reviewToken) {
                            return;
                          }

                          confirm({
                            visitId: selected.visitId,
                            prescriptionId: entry.prescriptionId,
                            requestId: crypto.randomUUID(),
                            reviewToken: review.reviewToken,
                          });
                        }}
                      >
                        Xác nhận đã thu tiền và cấp thuốc
                      </button>
                    )}
                  </div>
                )}

                {receipt?.prescriptionId === entry.prescriptionId && (
                  <ReceiptDetails receipt={receipt} />
                )}
              </li>
            ))}
          </ul>

          {attempt && (
            <div className={notice}>
              <p>
                Chưa rõ kết quả. Hãy kiểm tra biên nhận hoặc gửi lại yêu cầu cũ
                trước khi thu tiền hay giao thuốc lần nữa.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={buttonStyles.secondary}
                  disabled={pending}
                  onClick={() =>
                    run(() =>
                      loadReceipt(attempt.visitId, attempt.prescriptionId),
                    )
                  }
                >
                  Kiểm tra biên nhận
                </button>

                <button
                  type="button"
                  className={buttonStyles.primary}
                  disabled={pending}
                  onClick={() => confirm(attempt)}
                >
                  Gửi lại yêu cầu mua đơn
                </button>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonStyles.secondary}
              disabled={locked}
              onClick={() => openVisit(selected)}
            >
              Tải lại danh sách đơn
            </button>

            <button
              type="button"
              className={buttonStyles.secondary}
              disabled={locked}
              onClick={() => {
                clearVisit();
                setError(undefined);
              }}
            >
              Kết thúc tại nhà thuốc
            </button>
          </div>
        </section>
      )}

      <WorkNotice error={error} pending={pending} />
    </div>
  );
}
