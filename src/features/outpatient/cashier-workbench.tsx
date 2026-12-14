'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';
import { CashierFinance } from '@/features/clinical/cashier-finance';

import {
  confirmExaminationPayment,
  findCashierVisits,
  reviewExaminationPayment,
  reviewSettlement,
} from './cashier-actions';
import { SettlementReviewPanel } from './settlement-review';
import type { SettlementReview } from './settlement-contracts';

import {
  categories,
  methods,
  money,
  paymentMethod,
  ticketLabels,
  type CashierVisit,
  type PaymentMethod,
  type Visit,
} from './contracts';

import {
  fieldStyle,
  formStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from './work-controls';

type PaymentAttempt = {
  visitId: string;
  quoteToken: string;
  method: PaymentMethod;
};

type SelectedSettlement = {
  visit: CashierVisit;
  review: SettlementReview;
  rooms: Visit['rooms'];
};

export function CashierWorkbench() {
  const [matches, setMatches] = useState<CashierVisit[]>();
  const [searchedSettled, setSearchedSettled] = useState(false);
  const [selected, setSelected] = useState<CashierVisit>();
  const [review, setReview] = useState<Visit>();
  const [attempt, setAttempt] = useState<PaymentAttempt>();
  const [needsReview, setNeedsReview] = useState(false);
  const [settlement, setSettlement] = useState<SelectedSettlement>();
  const [settlementLocked, setSettlementLocked] = useState(false);
  const { error, pending, run, setError } = useWorkRequest();

  function openVisit(match: CashierVisit) {
    setSettlement(undefined);
    setSelected(match);

    if (!attempt) {
      setReview(undefined);
    }

    run(async () => {
      const result = await reviewExaminationPayment(match.visitId);

      if (result.error) {
        return setError(result.error);
      }

      // An unpaid readback cannot resolve an in-flight submission.
      if (attempt && result.data.intakeStatus === 'awaiting_payment') {
        return setError({
          message:
            'Bệnh viện vẫn báo chờ thanh toán. Hãy gửi lại đúng yêu cầu ban đầu để xác minh kết quả trước khi thu thêm.',
        });
      }

      setReview(result.data);
      setAttempt(undefined);
      setNeedsReview(false);
    });
  }

  function openSettlement(visit: CashierVisit) {
    setSelected(undefined);
    setSettlement(undefined);

    run(async () => {
      const [result, payment] = await Promise.all([
        reviewSettlement(visit.visitId),
        reviewExaminationPayment(visit.visitId),
      ]);

      if (result.error) {
        return setError(result.error);
      }

      setSettlement({
        visit,
        review: result.data,
        rooms: payment.data?.rooms ?? [],
      });
    });
  }

  function confirm(payment: PaymentAttempt) {
    run(async () => {
      setAttempt(payment);

      const result = await confirmExaminationPayment(payment);

      if (result.error) {
        if (!result.error.uncertain) {
          setAttempt(undefined);

          // A definitive rejection requires a fresh review before confirming.
          setNeedsReview(true);
        }

        return setError(result.error);
      }

      setAttempt(undefined);
      setNeedsReview(false);
      setReview(result.data);
    });
  }

  const quote =
    review?.intakeStatus === 'awaiting_payment' ? review.quote : undefined;
  const dueMethod = quote && paymentMethod(quote.amountVnd);
  const payment = review?.intakeStatus === 'paid' ? review.payment : undefined;

  return (
    <div className="grid gap-4">
      <form
        className={formStyle}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const scope = form.get('scope') === 'settled' ? 'settled' : 'open';

          run(async () => {
            setMatches(undefined);
            setSelected(undefined);
            setSettlement(undefined);
            setReview(undefined);
            setNeedsReview(false);

            const result = await findCashierVisits(form.get('mrn'), scope);

            if (result.error) {
              return setError(result.error);
            }

            setSearchedSettled(scope === 'settled');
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
            disabled={!!attempt || settlementLocked}
          />
        </label>

        <label className={fieldStyle}>
          Phạm vi tra cứu
          <select
            className={inputStyle}
            name="scope"
            disabled={pending || !!attempt || settlementLocked}
          >
            <option value="open">Lượt đang mở</option>
            <option value="settled">Lượt đã quyết toán</option>
          </select>
        </label>

        <button
          className={buttonStyles.primary}
          disabled={pending || !!attempt || settlementLocked}
        >
          Tìm lượt khám
        </button>
      </form>

      {matches?.length === 0 && (
        <p role="status">
          {searchedSettled
            ? 'Không có lượt khám đã quyết toán cho MRN này.'
            : 'Không có lượt khám đang mở cho MRN này. Hãy đối chiếu mã với người bệnh.'}
        </p>
      )}

      {!!matches?.length && (
        <ul
          aria-label="Lượt khám tìm thấy"
          className="m-0 grid list-none gap-2 p-0"
        >
          {matches.map((match) => (
            <li key={match.visitId} className="grid gap-3">
              <span>
                Số tiếp đón <strong>{match.receptionNumber}</strong> ·{' '}
                {match.registrationDate} ·{' '}
                {match.settledAt
                  ? 'Đã quyết toán lúc ' +
                    new Date(match.settledAt).toLocaleString('vi-VN', {
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })
                  : 'Đang mở'}
              </span>

              {match.actions.includes('READ_RECORDED_SETTLEMENT') ? (
                <button
                  className={buttonStyles.secondary}
                  type="button"
                  disabled={pending || !!attempt || settlementLocked}
                  onClick={() => openSettlement(match)}
                >
                  Xem quyết toán đã ghi nhận
                </button>
              ) : (
                <button
                  className={buttonStyles.secondary}
                  type="button"
                  disabled={pending || !!attempt || settlementLocked}
                  onClick={() => openVisit(match)}
                >
                  {match.actions.includes('REVIEW_EXAMINATION_PAYMENT')
                    ? 'Xem báo giá khám'
                    : 'Xem thanh toán đã ghi nhận'}
                </button>
              )}

              {match.actions.includes('REVIEW_ANCILLARY_FINANCE') && (
                <details>
                  <summary>Xem tài chính cận lâm sàng</summary>
                  <CashierFinance visitId={match.visitId} />
                </details>
              )}

              {match.actions.includes('REVIEW_SETTLEMENT') && (
                <button
                  className={buttonStyles.secondary}
                  type="button"
                  disabled={pending || !!attempt || settlementLocked}
                  onClick={() => openSettlement(match)}
                >
                  Rà soát quyết toán
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {settlement && (
        <SettlementReviewPanel
          key={settlement.visit.visitId}
          visit={settlement.visit}
          initial={settlement.review}
          rooms={settlement.rooms}
          onLockChange={setSettlementLocked}
        />
      )}

      {selected && (
        <div className={notice}>
          <h3>
            Số tiếp đón {selected.receptionNumber} · {selected.registrationDate}
          </h3>

          {review && (
            <>
              <p>
                Diện thanh toán{' '}
                <strong>{categories[review.paymentCategory]}</strong>
              </p>

              {quote && (
                <p>
                  Đơn giá mỗi phòng <strong>{money(quote.unitPriceVnd)}</strong>
                </p>
              )}

              <ul aria-label="Phòng khám" className="grid gap-1">
                {review.rooms.map((entry) => (
                  <li key={entry.room.id}>
                    {entry.room.code} · {entry.room.name} ·{' '}
                    {money(entry.examinationPriceVnd)}
                    {'ticketNumber' in entry && (
                      <>
                        {' '}
                        · Số phòng <strong>{entry.ticketNumber}</strong> ·{' '}
                        {ticketLabels[entry.ticketStatus]}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          {quote && dueMethod && review && (
            <>
              <p>
                Tổng phải thu <strong>{money(quote.amountVnd)}</strong> ·{' '}
                {methods[dueMethod]}
              </p>

              {!attempt && !needsReview && (
                <button
                  className={buttonStyles.primary}
                  disabled={pending}
                  type="button"
                  onClick={() =>
                    confirm({
                      visitId: review.id,
                      quoteToken: quote.token,
                      method: dueMethod,
                    })
                  }
                >
                  Xác nhận thanh toán
                </button>
              )}
            </>
          )}

          {attempt && (
            <div className="grid justify-items-start gap-2">
              <p>
                Chưa xác nhận được kết quả. Hãy kiểm tra giao dịch hoặc gửi lại
                yêu cầu cũ. Không thu tiền lần nữa.
              </p>

              <button
                className={buttonStyles.primary}
                disabled={pending}
                type="button"
                onClick={() => confirm(attempt)}
              >
                Gửi lại đúng giao dịch
              </button>
            </div>
          )}

          {payment && (
            <div role="status">
              <h4>Thanh toán đã xác nhận</h4>

              <p>
                Mã giao dịch{' '}
                <strong className="wrap-anywhere">{payment.id}</strong>
              </p>

              <p>
                Đã thanh toán <strong>{money(payment.amountVnd)}</strong> ·{' '}
                {methods[payment.method]}
              </p>

              <p>
                Thời điểm ghi nhận{' '}
                {new Date(payment.postedAt).toLocaleString('vi-VN', {
                  timeZone: 'Asia/Ho_Chi_Minh',
                })}
              </p>
            </div>
          )}

          <button
            className={'mt-3 ' + buttonStyles.secondary}
            type="button"
            disabled={pending}
            onClick={() => openVisit(selected)}
          >
            {attempt || payment ? 'Kiểm tra giao dịch' : 'Tải lại báo giá'}
          </button>
        </div>
      )}

      <WorkNotice error={error} pending={pending} />
    </div>
  );
}
