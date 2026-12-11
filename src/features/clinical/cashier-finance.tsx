'use client';

import { useState } from 'react';

import { money } from '@/features/outpatient/contracts';
import { inputStyle, WorkNotice } from '@/features/outpatient/work-controls';

import {
  approveAncillary,
  readAncillaryFinance,
  recordAncillaryDeposit,
} from './ancillary-actions';
import { stages } from './contracts';
import {
  ClinicalSection,
  CommandForm,
  Field,
  Narrative,
  RefreshButton,
  optionalValue,
  useClinicalRead,
  value,
} from './controls';

export function CashierFinance({ visitId }: { visitId: string }) {
  const review = useClinicalRead(() => readAncillaryFinance(visitId));
  const [received, setReceived] = useState<number>();
  const [selected, setSelected] = useState<string[]>([]);
  const snapshot = review.data;
  const balance = snapshot?.balance;
  const pending =
    snapshot?.orders.filter(
      (order) => order.stage === 'awaiting_authorization',
    ) ?? [];
  const coverageOrders = pending.filter(
    (order) =>
      snapshot?.paymentCategory === 'bhyt' &&
      order.service.bhytCoverageBasisPoints == null &&
      selected.includes(order.id),
  );

  function onReceipt(receipt: { receivedVnd?: number | null }) {
    setReceived(receipt.receivedVnd ?? 0);
    setSelected([]);
    review.load();
  }

  return (
    <ClinicalSection title="Tài chính cận lâm sàng">
      <RefreshButton load={review.load} pending={review.pending}>
        Tải thông tin tài chính cận lâm sàng
      </RefreshButton>
      <WorkNotice error={review.error} pending={review.pending} />

      {snapshot === null && (
        <p>
          Thông tin đã thay đổi trong khi tải. Hãy tải lại trước khi thu tiền.
        </p>
      )}
      {received !== undefined && (
        <p role="status">
          Thực thu giao dịch vừa ghi nhận <strong>{money(received)}</strong>
        </p>
      )}

      {snapshot && balance && (
        <>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt>Phần người bệnh trả dự kiến</dt>
              <dd className="m-0 font-semibold">
                {money(balance.knownProposedPatientPayVnd)}
                {balance.unknownProposedOrderCount > 0 &&
                  ' · ' +
                    balance.unknownProposedOrderCount +
                    ' chỉ định chưa rõ'}
              </dd>
            </div>
            <div>
              <dt>Tiền tạm ứng còn khả dụng</dt>
              <dd className="m-0 font-semibold">
                {money(balance.availableVnd)}
              </dd>
            </div>
            <div>
              <dt>Tiền thực thu cận lâm sàng</dt>
              <dd className="m-0 font-semibold">
                {money(balance.depositsVnd + balance.topUpsVnd)}
              </dd>
            </div>
            <div>
              <dt>Đã giữ cho dịch vụ chưa thực hiện</dt>
              <dd className="m-0">{money(balance.committedNotPerformedVnd)}</dd>
            </div>
            <div>
              <dt>Phần người bệnh trả cho dịch vụ đã thực hiện</dt>
              <dd className="m-0">{money(balance.performedPatientPayVnd)}</dd>
            </div>
          </dl>

          {!!snapshot.orders.length && (
            <ul className="grid gap-2">
              {snapshot.orders.map((order) => (
                <li key={order.id}>
                  {order.service.name} · {stages[order.stage]} · Dự kiến{' '}
                  {order.estimatedPatientPayVnd == null
                    ? 'chưa xác định'
                    : money(order.estimatedPatientPayVnd)}
                  {order.confirmedPatientPayVnd != null &&
                    ' · Đã duyệt ' + money(order.confirmedPatientPayVnd)}
                </li>
              ))}
            </ul>
          )}

          {!!pending.length && (
            <CommandForm
              label="Ghi nhận duyệt chỉ định"
              replayable
              prepare={(form) => {
                const coverage = Object.fromEntries(
                  coverageOrders.map(({ id }) => [
                    id,
                    {
                      patientPayVnd: Number(value(form, id + '-share')),
                      reference: value(form, id + '-reference'),
                    },
                  ]),
                );
                const body = {
                  visitId,
                  requestId: crypto.randomUUID(),
                  expectedRevision: snapshot.revision,
                  orderIds: form.getAll('orderIds'),
                  coverage: coverageOrders.length ? coverage : undefined,
                  receivedVnd: Number(value(form, 'receivedVnd')),
                  cashierExplanation: optionalValue(form, 'cashierExplanation'),
                  deferToSettlement: form.has('deferToSettlement'),
                };

                return () => approveAncillary(body);
              }}
              onSuccess={onReceipt}
            >
              <legend className="font-semibold">Chỉ định cần duyệt</legend>
              {pending.map((order) => (
                <label key={order.id}>
                  <input
                    type="checkbox"
                    name="orderIds"
                    value={order.id}
                    checked={selected.includes(order.id)}
                    onChange={(event) => {
                      const checked = event.target.checked;

                      setSelected((current) =>
                        checked
                          ? [...current, order.id]
                          : current.filter((id) => id !== order.id),
                      );
                    }}
                  />{' '}
                  {order.service.name} · {order.id.slice(0, 8)}
                </label>
              ))}

              {coverageOrders.map((order) => (
                <div
                  key={order.id}
                  className="grid gap-2 rounded-lg border border-line p-3"
                >
                  <strong>{order.service.name} · Xác nhận BHYT</strong>
                  <Field label="Phần người bệnh trả đã xác nhận (₫)">
                    <input
                      className={inputStyle}
                      type="number"
                      min="0"
                      max={order.priceVnd}
                      step="1"
                      name={order.id + '-share'}
                      required
                    />
                  </Field>

                  <Field label="Mã tham chiếu căn cứ BHYT">
                    <input
                      className={inputStyle}
                      name={order.id + '-reference'}
                      maxLength={128}
                      required
                    />
                  </Field>
                </div>
              ))}

              <Field label="Thực thu khi duyệt (₫)">
                <input
                  className={inputStyle}
                  name="receivedVnd"
                  type="number"
                  min="0"
                  step="1"
                  required
                  defaultValue="0"
                />
              </Field>

              <label>
                <input type="checkbox" name="deferToSettlement" /> Đã thỏa thuận
                chuyển phần còn thiếu sang quyết toán
              </label>
              <Narrative
                label="Giải thích khoản thu hoặc thỏa thuận"
                name="cashierExplanation"
                limit={500}
                required={false}
              />
            </CommandForm>
          )}

          <details>
            <summary>Ghi nhận tạm ứng hoặc nộp thêm</summary>
            <CommandForm
              label="Ghi nhận tiền tạm ứng"
              replayable
              prepare={(form) => {
                const body = {
                  visitId,
                  requestId: crypto.randomUUID(),
                  expectedRevision: snapshot.revision,
                  receivedVnd: Number(value(form, 'receivedVnd')),
                  reason: value(form, 'reason'),
                };

                return () => recordAncillaryDeposit(body);
              }}
              onSuccess={onReceipt}
            >
              <Field label="Thực thu tạm ứng (₫)">
                <input
                  className={inputStyle}
                  name="receivedVnd"
                  type="number"
                  min="1"
                  step="1"
                  required
                />
              </Field>

              <Narrative
                label="Lý do thu tạm ứng hoặc nộp thêm"
                name="reason"
                limit={500}
              />
            </CommandForm>
          </details>
        </>
      )}
    </ClinicalSection>
  );
}
