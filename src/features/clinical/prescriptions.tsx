'use client';

import { useState } from 'react';

import { buttonStyles } from '@/components/ui-styles';
import { inputStyle, WorkNotice } from '@/features/outpatient/work-controls';

import {
  type Medication,
  type Prescription,
  type PrescriptionItemInput,
} from './contracts';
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
import {
  readPrescriptions,
  resolvePrescription,
  savePrescription,
  searchMedications,
} from './doctor-actions';

type Line = {
  key: string;
  medication?: Medication;
  item?: PrescriptionItemInput;
};

const statusLabels = {
  draft: 'Bản nháp',
  signed: 'Đã ký',
  cancelled: 'Đã hủy',
  superseded: 'Đã thay thế',
};

function MedicationLine({
  line,
  options,
  remove,
}: {
  line: Line;
  options: Medication[];
  remove: () => void;
}) {
  const prefix = line.key + '-';
  const entries =
    line.medication && !options.some(({ id }) => id === line.medication?.id)
      ? [line.medication, ...options]
      : options;

  return (
    <div className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-2">
      <Field label="Thuốc">
        <select
          name={prefix + 'medicationId'}
          className={inputStyle}
          defaultValue={line.item?.medicationId ?? ''}
          required
        >
          <option value="">Chọn thuốc</option>
          {entries.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {[
                entry.code,
                entry.genericName,
                entry.brandName,
                entry.strength,
                entry.dosageForm,
              ]
                .filter(Boolean)
                .join(' · ')}
            </option>
          ))}
        </select>
      </Field>

      {(
        [
          ['dosage', 'Liều dùng', 500],
          ['administrationRoute', 'Đường dùng', 80],
          ['frequency', 'Tần suất', 500],
          ['quantityUnit', 'Đơn vị cấp', 40],
          ['instructions', 'Hướng dẫn', 2000],
        ] as const
      ).map(([key, label, maxLength]) => (
        <Field key={key} label={label}>
          <input
            name={prefix + key}
            className={inputStyle}
            defaultValue={line.item?.[key] ?? ''}
            maxLength={maxLength}
            required={key !== 'instructions'}
          />
        </Field>
      ))}

      <Field label="Số lượng">
        <input
          type="number"
          name={prefix + 'quantity'}
          className={inputStyle}
          min="0.001"
          max="999999999.999"
          step="0.001"
          defaultValue={line.item?.quantity}
          required
        />
      </Field>

      <Field label="Số ngày dùng">
        <input
          type="number"
          name={prefix + 'durationDays'}
          className={inputStyle}
          min="1"
          step="1"
          defaultValue={line.item?.durationDays ?? ''}
        />
      </Field>

      <Field label="Ngày bắt đầu">
        <input
          type="date"
          name={prefix + 'startsOn'}
          className={inputStyle}
          defaultValue={line.item?.startsOn ?? ''}
        />
      </Field>

      <Field label="Ngày kết thúc">
        <input
          type="date"
          name={prefix + 'endsOn'}
          className={inputStyle}
          defaultValue={line.item?.endsOn ?? ''}
        />
      </Field>

      <label>
        <input
          type="checkbox"
          name={prefix + 'asNeeded'}
          defaultChecked={line.item?.asNeeded}
        />{' '}
        Dùng khi cần
      </label>
      <button type="button" className={buttonStyles.secondary} onClick={remove}>
        Bỏ dòng thuốc
      </button>
    </div>
  );
}

function PrescriptionEditor({
  encounterId,
  prescription,
  options,
  onSave,
}: {
  encounterId: string;
  prescription?: Prescription;
  options: Medication[];
  onSave: () => void;
}) {
  const [lines, setLines] = useState<Line[]>(() =>
    (prescription?.items ?? []).map(({ id, medication, ...item }) => ({
      key: id,
      medication,
      item: { ...item, medicationId: medication.id },
    })),
  );

  return (
    <CommandForm
      label={
        prescription ? 'Lưu phiên bản đơn thuốc' : 'Tạo bản nháp đơn thuốc'
      }
      replayable={!prescription}
      prepare={(form) => {
        const items = lines.map(({ key }) => {
          const prefix = key + '-';
          const duration = optionalValue(form, prefix + 'durationDays');

          return {
            medicationId: value(form, prefix + 'medicationId'),
            dosage: value(form, prefix + 'dosage'),
            administrationRoute: value(form, prefix + 'administrationRoute'),
            frequency: value(form, prefix + 'frequency'),
            quantity: Number(value(form, prefix + 'quantity')),
            quantityUnit: value(form, prefix + 'quantityUnit'),
            durationDays: duration ? Number(duration) : undefined,
            startsOn: optionalValue(form, prefix + 'startsOn'),
            endsOn: optionalValue(form, prefix + 'endsOn'),
            instructions: optionalValue(form, prefix + 'instructions'),
            asNeeded: form.has(prefix + 'asNeeded'),
          };
        });
        const body = prescription
          ? {
              prescriptionId: prescription.id,
              expectedRevision: prescription.revision,
              items,
            }
          : { requestId: crypto.randomUUID(), items };

        return () => savePrescription(encounterId, body);
      }}
      onSuccess={() => {
        if (!prescription) {
          setLines([]);
        }

        onSave();
      }}
    >
      {lines.map((line) => (
        <MedicationLine
          key={line.key}
          line={line}
          options={options}
          remove={() =>
            setLines((current) => current.filter(({ key }) => key !== line.key))
          }
        />
      ))}

      <button
        type="button"
        className={buttonStyles.secondary + ' justify-self-start'}
        disabled={lines.length >= 30}
        onClick={() =>
          setLines((current) => [...current, { key: crypto.randomUUID() }])
        }
      >
        Thêm dòng thuốc
      </button>
    </CommandForm>
  );
}

export function Prescriptions({
  encounterId,
  doctorId,
  status,
}: {
  encounterId: string;
  doctorId?: string | null;
  status: string;
}) {
  const records = useClinicalRead(() => readPrescriptions(encounterId));
  const [medications, setMedications] = useState<Medication[]>([]);
  const editable = status === 'in_progress';
  const canDiscard =
    editable || status === 'paused' || status === 'left_during_care';

  return (
    <ClinicalSection title="Đơn thuốc của phòng">
      <RefreshButton load={records.load} pending={records.pending}>
        Tải đơn thuốc của phòng
      </RefreshButton>
      <WorkNotice error={records.error} pending={records.pending} />

      {editable && (
        <>
          <CommandForm
            label="Tìm thuốc"
            prepare={(form) => {
              const query = value(form, 'query');

              return () => searchMedications(query);
            }}
            onSuccess={setMedications}
          >
            <Field label="Mã hoặc tên hoạt chất">
              <input name="query" className={inputStyle} maxLength={100} />
            </Field>
          </CommandForm>

          <p>
            {medications.length
              ? 'Có ' +
                medications.length +
                ' thuốc để chọn. Thu hẹp từ khóa khi cần.'
              : 'Tìm trong danh mục để chọn thuốc.'}
          </p>

          <PrescriptionEditor
            encounterId={encounterId}
            options={medications}
            onSave={records.load}
          />
        </>
      )}

      {records.data?.length === 0 && <p>Phòng này chưa có đơn thuốc.</p>}

      {records.data?.map((prescription) => {
        const { id, number, revision, status, items, prescriberId } =
          prescription;
        const canEdit =
          status === 'draft' && editable && prescriberId === doctorId;

        return (
          <article
            key={id}
            className="grid gap-2 rounded-lg border border-line p-3"
          >
            <h4 className="m-0">
              {number} · {statusLabels[status]} · Phiên bản {revision}
            </h4>
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  {item.medication.genericName} · {item.dosage} ·{' '}
                  {item.administrationRoute} · {item.frequency} ·{' '}
                  {item.quantity} {item.quantityUnit}
                </li>
              ))}
            </ul>

            {canEdit && (
              <>
                <details>
                  <summary>Sửa bản nháp</summary>
                  <PrescriptionEditor
                    key={revision}
                    encounterId={encounterId}
                    prescription={prescription}
                    options={medications}
                    onSave={records.load}
                  />
                </details>

                {items.length ? (
                  <CommandForm
                    label="Ký đơn thuốc đã lưu"
                    replayable
                    prepare={() => () =>
                      resolvePrescription(encounterId, 'signature', {
                        prescriptionId: id,
                        expectedRevision: revision,
                      })
                    }
                    onSuccess={records.load}
                  />
                ) : (
                  <p>Thêm ít nhất một thuốc và lưu bản nháp trước khi ký.</p>
                )}
              </>
            )}

            {status === 'draft' && !canEdit && (
              <p>
                Chỉ bác sĩ lập đơn đang được phân công mới có thể sửa và ký khi
                phòng đang khám.
              </p>
            )}

            {status === 'draft' && canDiscard && (
              <details>
                <summary>Hủy đơn nháp</summary>
                <CommandForm
                  label="Xác nhận hủy đơn nháp"
                  prepare={(form) => {
                    const reason = value(form, 'reason');

                    return () =>
                      resolvePrescription(encounterId, 'discard', {
                        prescriptionId: id,
                        expectedRevision: revision,
                        reason,
                      });
                  }}
                  onSuccess={records.load}
                >
                  <Narrative
                    label="Lý do hủy đơn nháp"
                    name="reason"
                    limit={500}
                  />
                </CommandForm>
              </details>
            )}

            {status === 'signed' && (
              <p>
                Đơn đã ký được lưu theo phiên bản. Chức năng lập đơn thay thế
                nằm ngoài màn hình này.
              </p>
            )}
          </article>
        );
      })}
    </ClinicalSection>
  );
}
