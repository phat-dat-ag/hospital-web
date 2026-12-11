'use client';

import { useState } from 'react';

import { buttonStyles } from '@/components/ui-styles';
import type { Result } from '@/features/outpatient/contracts';
import { inputStyle, WorkNotice } from '@/features/outpatient/work-controls';

import {
  initialServiceGrants,
  performService,
  readServiceResult,
  readServiceWork,
  saveServiceResult,
  verifyServiceResult,
} from './ancillary-actions';
import { stages, type WorkItem } from './contracts';
import {
  ClinicalSection,
  CommandForm,
  Field,
  Narrative,
  RefreshButton,
  useClinicalRead,
  value,
} from './controls';
import { ResultValue } from './doctor-orders';
import { canVerifyDraft, performanceAction } from './policy';

const performanceLabels = {
  start: 'Nhận chỉ định',
  'work-start': 'Ghi nhận bắt đầu thực hiện',
  performance: 'Xác nhận đã thực hiện dịch vụ',
};

type Grants = NonNullable<
  Awaited<ReturnType<typeof initialServiceGrants>>['data']
>;
type Work = NonNullable<Awaited<ReturnType<typeof readServiceWork>>['data']>;
type Results = NonNullable<
  Awaited<ReturnType<typeof readServiceResult>>['data']
>;

export function AncillaryWorkbench({ initial }: { initial: Result<Grants> }) {
  const [selected, setSelected] = useState<Grants[number]>();

  return (
    <div className="grid gap-3">
      <WorkNotice error={initial.error} />
      {initial.data?.length === 0 && (
        <p>Bạn hiện chưa được phân quyền dịch vụ nào.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {initial.data?.map((entry) => (
          <button
            type="button"
            key={entry.serviceId}
            className={buttonStyles.secondary}
            aria-pressed={selected?.serviceId === entry.serviceId}
            onClick={() => setSelected(entry)}
          >
            {entry.code} · {entry.name}
          </button>
        ))}
      </div>

      {selected && (
        <ServiceWorklist key={selected.serviceId} service={selected} />
      )}
    </div>
  );
}

function ServiceWorklist({ service }: { service: Grants[number] }) {
  const { serviceId } = service;
  const work = useClinicalRead(() => readServiceWork(serviceId));
  const [selected, setSelected] = useState<WorkItem>();
  const [worked, setWorked] = useState<WorkItem>();

  return (
    <ClinicalSection title={service.name}>
      <p className="m-0">
        {(work.data?.canVerify ?? service.canVerify)
          ? 'Có quyền xác minh kết quả của người khác.'
          : 'Quyền thực hiện dịch vụ.'}
      </p>
      <RefreshButton load={work.load} pending={work.pending}>
        Tải danh sách chỉ định dịch vụ
      </RefreshButton>
      <WorkNotice error={work.error} pending={work.pending} />

      {work.data === null && (
        <p>Bạn hiện không có quyền đối với dịch vụ này.</p>
      )}
      {work.data?.items.length === 0 && (
        <p>Hiện không có chỉ định đang chờ xử lý.</p>
      )}

      <ul className="m-0 grid list-none gap-2 p-0">
        {work.data?.items.map((item) => (
          <li
            key={item.order.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"
          >
            <span className="wrap-anywhere">
              {stages[item.order.stage]} · <code>{item.order.id}</code>
            </span>
            <button
              type="button"
              className={buttonStyles.secondary}
              aria-pressed={selected?.order.id === item.order.id}
              onClick={() => {
                setSelected(item);
                setWorked(undefined);
              }}
            >
              Mở chỉ định
            </button>
          </li>
        ))}
      </ul>

      {work.data && selected && (
        <ServiceOrder
          key={selected.order.id}
          item={
            work.data.items.find(
              ({ order }) => order.id === selected.order.id,
            ) ??
            worked ??
            selected
          }
          actor={work.data.actor}
          canVerify={work.data.canVerify}
          onChange={(item) => {
            setWorked(item);
            work.load();
          }}
        />
      )}
    </ClinicalSection>
  );
}

function ServiceOrder({
  item,
  actor,
  canVerify,
  onChange,
}: {
  item: WorkItem;
  actor: Work['actor'];
  canVerify: boolean;
  onChange: (item: WorkItem) => void;
}) {
  const { order, clinicalRequest, operator } = item;
  const { id: orderId, service, stage } = order;
  const target = { serviceId: service.id, orderId };
  const results = useClinicalRead(() => readServiceResult(target));
  const [verified, setVerified] = useState(false);
  const draft = results.data?.draft;
  const resultStage = [
    'awaiting_result',
    'awaiting_verification',
    'verified',
    'correction_pending',
  ].includes(stage);
  const canDraft =
    results.data &&
    (draft
      ? draft.reportedBy === actor
      : (stage === 'awaiting_result' && operator?.assignedPerformer) ||
        (!!results.data.current && (canVerify || operator?.assignedPerformer)));
  const canSign = draft && canVerifyDraft(canVerify, actor, draft.reportedBy);
  const action = performanceAction(item);

  return (
    <article className="grid gap-2 rounded-lg border border-line p-3">
      <h4 className="m-0">
        {service.name} · {verified ? stages.verified : stages[stage]}
      </h4>
      <p className="m-0 wrap-anywhere">
        Mã chỉ định <code>{orderId}</code>
      </p>
      <p className="m-0 whitespace-pre-wrap wrap-anywhere">{clinicalRequest}</p>

      {stage === 'awaiting_authorization' && (
        <p>Cần thu ngân duyệt trước khi nhận chỉ định.</p>
      )}

      {operator?.roomDeparted &&
        ['awaiting_authorization', 'authorized', 'in_progress'].includes(
          stage,
        ) && (
          <p>
            Người bệnh đã rời phòng trước khi thực hiện dịch vụ. Chờ bác sĩ hủy
            chỉ định.
          </p>
        )}

      {action && (
        <CommandForm
          label={performanceLabels[action]}
          prepare={() => () => performService({ ...target, action })}
          onSuccess={onChange}
        />
      )}

      {resultStage && (
        <>
          <RefreshButton load={results.load} pending={results.pending}>
            Tải bản nháp và kết quả
          </RefreshButton>
          <WorkNotice error={results.error} pending={results.pending} />

          {results.data?.current && (
            <p>
              Đã xác minh · Phiên bản {results.data.current.revision} ·{' '}
              <ResultValue values={results.data.current.values} />
            </p>
          )}

          {draft && (
            <p>
              Bản nháp chờ xác minh · <ResultValue values={draft.values} />
            </p>
          )}

          {canDraft && results.data && (
            <ResultEditor
              key={draft?.id ?? results.data.current?.id ?? 'initial'}
              service={service}
              orderId={orderId}
              results={results.data}
              onSave={() => {
                setVerified(false);
                results.load();
                onChange(item);
              }}
            />
          )}

          {canSign && (
            <CommandForm
              label="Xác minh kết quả đã xem"
              prepare={() => () =>
                verifyServiceResult({ ...target, draftId: draft.id })
              }
              onSuccess={(current) => {
                setVerified(true);
                results.setData({
                  current,
                  history: [current, ...(results.data?.history ?? [])],
                });
                onChange({ ...item, order: { ...order, stage: 'verified' } });
              }}
            />
          )}

          {draft?.reportedBy === actor && (
            <p>Cần người xác minh khác có quyền tại dịch vụ này.</p>
          )}
        </>
      )}
    </article>
  );
}

function ResultEditor({
  service,
  orderId,
  results,
  onSave,
}: {
  service: WorkItem['order']['service'];
  orderId: string;
  results: Results;
  onSave: () => void;
}) {
  const { draft, current } = results;
  const lab = service.kind === 'lab';
  const values = draft?.values ?? current?.values;

  return (
    <CommandForm
      label={current ? 'Lưu bản nháp hiệu chỉnh' : 'Lưu bản nháp kết quả'}
      prepare={(form) => {
        const measurement = lab
          ? {
              numericValue: Number(value(form, 'numericValue')),
              unit: value(form, 'unit'),
            }
          : { text: value(form, 'text') };
        const body = {
          serviceId: service.id,
          orderId,
          expectedRevision: current?.revision ?? 0,
          expectedDraftId: draft?.id,
          correctionReason: current
            ? value(form, 'correctionReason')
            : undefined,
          ...measurement,
        };

        return () => saveServiceResult(body);
      }}
      onSuccess={onSave}
    >
      {lab ? (
        <>
          <Field label="Giá trị đo">
            <input
              type="number"
              name="numericValue"
              required
              className={inputStyle}
              step="0.000001"
              defaultValue={values?.numericValue ?? ''}
            />
          </Field>

          <Field label="Đơn vị đo">
            <input
              name="unit"
              required
              className={inputStyle}
              maxLength={40}
              defaultValue={values?.unit ?? ''}
            />
          </Field>
        </>
      ) : (
        <Narrative
          label="Báo cáo kết quả"
          name="text"
          limit={4000}
          value={values?.text}
        />
      )}

      {current && (
        <Narrative
          label="Lý do hiệu chỉnh"
          name="correctionReason"
          limit={500}
          value={draft?.values.correctionReason}
        />
      )}
    </CommandForm>
  );
}
