'use client';

import { inputStyle, WorkNotice } from '@/features/outpatient/work-controls';

import {
  ClinicalSection,
  CommandForm,
  Field,
  Narrative,
  RefreshButton,
  useClinicalRead,
  value,
} from './controls';
import {
  stages,
  type Assignment,
  type Order,
  type ResultValues,
} from './contracts';
import {
  cancelOrder,
  changeRoom,
  createOrder,
  readDoctorOrders,
  readDoctorResult,
  readServiceCatalog,
} from './doctor-actions';
import { resumeState } from './policy';

export function ResultValue({ values }: { values: ResultValues }) {
  return (
    <span className="whitespace-pre-wrap wrap-anywhere">
      {values.numericValue != null
        ? [values.numericValue, values.unit].filter(Boolean).join(' ')
        : values.text}
      {values.correctionReason &&
        ' · Lý do hiệu chỉnh: ' + values.correctionReason}
    </span>
  );
}

function DoctorResult({ room, order }: { room: Assignment; order: Order }) {
  const result = useClinicalRead(() =>
    readDoctorResult({
      visitId: room.ticket.visitId,
      encounterId: room.encounterId,
      orderId: order.id,
    }),
  );

  return (
    <>
      <RefreshButton load={result.load} pending={result.pending}>
        Đọc kết quả đã xác minh
      </RefreshButton>
      <WorkNotice error={result.error} pending={result.pending} />
      {result.data &&
        (result.data.current ? (
          <p>
            Phiên bản {result.data.current.revision} ·{' '}
            <ResultValue values={result.data.current.values} />
          </p>
        ) : (
          <p>Chưa có kết quả đã xác minh.</p>
        ))}
    </>
  );
}

export function DoctorOrders({
  room,
  onRoom,
  onRefreshRoom,
}: {
  room: Assignment;
  onRoom: (room: Assignment) => void;
  onRefreshRoom: () => void;
}) {
  const encounterId = room.encounterId;
  const orders = useClinicalRead(() => readDoctorOrders(encounterId));
  const catalog = useClinicalRead(readServiceCatalog);
  const awaiting = room.awaitedResults;
  const readiness = awaiting && resumeState(awaiting);
  const editable = room.status === 'in_progress';
  const activeOrders =
    orders.data?.filter(
      ({ order }) =>
        !['verified', 'cancelled', 'correction_pending'].includes(order.stage),
    ) ?? [];

  function reloadOrders() {
    orders.load();

    if (room.status === 'paused') {
      onRefreshRoom();
    }
  }

  return (
    <ClinicalSection title="Chỉ định cận lâm sàng">
      <div className="flex flex-wrap gap-2">
        <RefreshButton load={reloadOrders} pending={orders.pending}>
          Tải chỉ định và trạng thái
        </RefreshButton>
        {editable && (
          <RefreshButton load={catalog.load} pending={catalog.pending}>
            Tải danh mục dịch vụ
          </RefreshButton>
        )}
      </div>

      <WorkNotice
        error={orders.error ?? catalog.error}
        pending={orders.pending || catalog.pending}
      />

      {editable &&
        catalog.data &&
        (catalog.data.length ? (
          <CommandForm
            label="Tạo chỉ định"
            replayable
            prepare={(form) => {
              const body = {
                requestId: crypto.randomUUID(),
                serviceId: value(form, 'serviceId'),
                required: form.has('required'),
                clinicalRequest: value(form, 'clinicalRequest'),
              };

              return () => createOrder(encounterId, body);
            }}
            onSuccess={orders.load}
          >
            <Field label="Dịch vụ cận lâm sàng">
              <select className={inputStyle} name="serviceId" required>
                <option value="">Chọn dịch vụ</option>
                {catalog.data.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {entry.code} · {entry.name}
                  </option>
                ))}
              </select>
            </Field>

            <Narrative
              label="Yêu cầu lâm sàng"
              name="clinicalRequest"
              limit={2000}
            />

            <label>
              <input type="checkbox" name="required" defaultChecked /> Bắt buộc
              có kết quả để hoàn tất phòng
            </label>
          </CommandForm>
        ) : (
          <p>Danh mục hiện chưa có dịch vụ khả dụng.</p>
        ))}

      {orders.data?.length === 0 && <p>Phòng này chưa có chỉ định.</p>}

      {orders.data?.map(({ order, clinicalRequest }) => (
        <article
          key={order.id}
          className="grid gap-2 rounded-lg border border-line p-3"
        >
          <h4 className="m-0">{order.service.name}</h4>
          <p className="m-0">
            {stages[order.stage]} ·{' '}
            {order.required ? 'Bắt buộc' : 'Không bắt buộc để hoàn tất phòng'}
          </p>
          <p className="m-0 whitespace-pre-wrap wrap-anywhere">
            {clinicalRequest}
          </p>
          <p className="m-0 wrap-anywhere">
            <small>Mã chỉ định {order.id}</small>
          </p>

          <DoctorResult room={room} order={order} />

          {!order.workStartedAt &&
            ['awaiting_authorization', 'authorized', 'in_progress'].includes(
              order.stage,
            ) && (
              <details>
                <summary>Người bệnh từ chối hoặc cần hủy chỉ định</summary>
                <CommandForm
                  label="Xác nhận hủy chỉ định"
                  prepare={(form) => {
                    const reason = value(form, 'reason');

                    return () =>
                      cancelOrder(encounterId, { orderId: order.id, reason });
                  }}
                  onSuccess={reloadOrders}
                >
                  <Narrative
                    label="Lý do hủy hoặc nội dung từ chối"
                    name="reason"
                    limit={500}
                  />
                </CommandForm>
              </details>
            )}
        </article>
      ))}

      {editable && !!activeOrders.length && (
        <CommandForm
          label="Tạm dừng để chờ kết quả đã chọn"
          prepare={(form) => {
            const orderIds = form.getAll('awaitOrder');

            return () => changeRoom(encounterId, 'pause', { orderIds });
          }}
          onSuccess={onRoom}
        >
          <legend className="font-semibold">
            Chỉ định cần chờ trước khi tiếp tục
          </legend>
          {activeOrders.map(({ order }) => (
            <label key={order.id}>
              <input type="checkbox" name="awaitOrder" value={order.id} />{' '}
              {order.service.name} · {order.id.slice(0, 8)}
            </label>
          ))}
        </CommandForm>
      )}

      {awaiting && (
        <div className="grid gap-2">
          <p>
            {readiness === 'waiting'
              ? 'Đang chờ ' + awaiting.pendingOrderIds.length + ' kết quả.'
              : readiness === 'acknowledge'
                ? 'Có chỉ định đã hủy. Xác nhận danh sách dưới đây để tiếp tục.'
                : 'Có thể tiếp tục khám khi người bệnh trở lại và phòng trống.'}
          </p>

          {!!awaiting.cancelledOrderIds.length && (
            <ul className="wrap-anywhere">
              {awaiting.cancelledOrderIds.map((id) => (
                <li key={id}>
                  {orders.data?.find(({ order }) => order.id === id)?.order
                    .service.name ?? 'Chỉ định'}{' '}
                  · {id}
                </li>
              ))}
            </ul>
          )}

          {readiness !== 'waiting' && (
            <CommandForm
              label={
                awaiting.cancelledOrderIds.length
                  ? 'Xác nhận chỉ định đã hủy và tiếp tục khám'
                  : 'Tiếp tục khám tại phòng này'
              }
              prepare={() => () =>
                changeRoom(
                  encounterId,
                  'resume',
                  awaiting.cancelledOrderIds.length
                    ? {
                        acknowledgedCancelledOrderIds:
                          awaiting.cancelledOrderIds,
                      }
                    : undefined,
                )
              }
              onSuccess={onRoom}
            />
          )}
        </div>
      )}
    </ClinicalSection>
  );
}
