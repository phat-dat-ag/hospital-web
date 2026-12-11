'use client';

import { useState } from 'react';

import { inputStyle, WorkNotice } from '@/features/outpatient/work-controls';

import {
  readChart,
  readChartCatalogs,
  saveConclusion,
  saveDiagnosis,
  saveNote,
  searchDiagnoses,
  signNote,
} from './doctor-actions';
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

type Chart = NonNullable<Awaited<ReturnType<typeof readChart>>['data']>;
type ChartNote = Chart['notes'][number];

const noteLabels = {
  patient_report: 'Bệnh sử do người bệnh trình bày',
  assessment: 'Đánh giá lâm sàng',
};

function NoteEditor({
  encounterId,
  record,
  type,
  onSave,
}: {
  encounterId: string;
  record?: ChartNote;
  type: ChartNote['type'];
  onSave: () => void;
}) {
  return (
    <CommandForm
      label={
        record
          ? 'Cập nhật ghi chú'
          : 'Lưu ' + noteLabels[type].toLocaleLowerCase('vi')
      }
      prepare={(form) => {
        const content = value(form, 'content');

        return () =>
          saveNote(
            encounterId,
            record
              ? {
                  noteId: record.id,
                  expectedRevision: record.revision,
                  content,
                }
              : { type, content },
          );
      }}
      onSuccess={onSave}
    >
      <Narrative
        label={noteLabels[type]}
        name="content"
        limit={10000}
        value={record?.content}
      />
    </CommandForm>
  );
}

export function DoctorChart({
  encounterId,
  doctorId,
  editable,
}: {
  encounterId: string;
  doctorId?: string | null;
  editable: boolean;
}) {
  const chart = useClinicalRead(() => readChart(encounterId));
  const record = chart.data;
  const templates = useClinicalRead(readChartCatalogs);
  const [diagnoses, setDiagnoses] = useState<
    NonNullable<Awaited<ReturnType<typeof searchDiagnoses>>['data']>
  >([]);
  const [templateText, setTemplateText] = useState<string>();
  const diagnosesList = record?.diagnoses.filter(
    (entry) => entry.status === 'active',
  );

  return (
    <ClinicalSection title="Hồ sơ lâm sàng tại phòng">
      <RefreshButton load={chart.load} pending={chart.pending}>
        Tải hồ sơ tại phòng
      </RefreshButton>
      <WorkNotice error={chart.error} pending={chart.pending} />

      {record && (
        <>
          {(['patient_report', 'assessment'] as const).map((type) => (
            <div key={type} className="grid gap-2">
              <h4>{noteLabels[type]}</h4>

              {record.notes
                .filter((entry) => entry.type === type)
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="grid gap-2 rounded-lg border border-line p-3"
                  >
                    <p className="m-0 whitespace-pre-wrap wrap-anywhere">
                      {entry.content}
                    </p>
                    <p className="m-0">
                      {entry.status === 'signed' ? 'Đã ký' : 'Bản nháp'}
                    </p>

                    {editable &&
                      entry.status === 'draft' &&
                      entry.authorDoctorId === doctorId && (
                        <>
                          <NoteEditor
                            key={entry.revision}
                            encounterId={encounterId}
                            type={type}
                            record={entry}
                            onSave={chart.load}
                          />

                          <CommandForm
                            label={
                              type === 'assessment'
                                ? 'Ký đánh giá đã lưu'
                                : 'Ký bệnh sử đã lưu'
                            }
                            prepare={() => () =>
                              signNote(encounterId, {
                                noteId: entry.id,
                                expectedRevision: entry.revision,
                              })
                            }
                            onSuccess={chart.load}
                          />
                        </>
                      )}
                  </div>
                ))}

              {editable && (
                <NoteEditor
                  encounterId={encounterId}
                  type={type}
                  onSave={chart.load}
                  key={record.notes.length}
                />
              )}
            </div>
          ))}

          <h4>Chẩn đoán</h4>

          {diagnosesList?.length ? (
            <ul className="m-0">
              {diagnosesList.map((entry) => (
                <li key={entry.id}>
                  {entry.primary ? 'Chẩn đoán chính' : 'Chẩn đoán kèm theo'} ·{' '}
                  {entry.code.code} · {entry.code.description}
                  {entry.clinicalDescription &&
                    ' · ' + entry.clinicalDescription}
                </li>
              ))}
            </ul>
          ) : (
            <p>Chưa ghi nhận chẩn đoán.</p>
          )}

          {editable && (
            <>
              <CommandForm
                label="Tìm mã chẩn đoán"
                prepare={(form) => {
                  const query = value(form, 'query');

                  return () => searchDiagnoses(query);
                }}
                onSuccess={setDiagnoses}
              >
                <Field label="Mã hoặc tên chẩn đoán">
                  <input className={inputStyle} name="query" maxLength={100} />
                </Field>
              </CommandForm>

              {!!diagnoses.length && (
                <CommandForm
                  label="Ghi chẩn đoán"
                  prepare={(form) => {
                    const body = {
                      diagnosisCodeId: value(form, 'diagnosisCodeId'),
                      primary: form.has('primary'),
                      clinicalDescription: optionalValue(
                        form,
                        'clinicalDescription',
                      ),
                    };

                    return () => saveDiagnosis(encounterId, body);
                  }}
                  onSuccess={chart.load}
                >
                  <Field label="Chọn mã chẩn đoán">
                    <select
                      className={inputStyle}
                      name="diagnosisCodeId"
                      required
                    >
                      <option value="">Chọn chẩn đoán</option>
                      {diagnoses.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.code} · {entry.description}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <label>
                    <input type="checkbox" name="primary" /> Đặt làm chẩn đoán
                    chính
                  </label>

                  <Narrative
                    label="Mô tả lâm sàng"
                    name="clinicalDescription"
                    limit={2000}
                    required={false}
                  />
                </CommandForm>
              )}
            </>
          )}

          <h4>Kết luận của phòng</h4>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {record.roomConclusion.conclusion || 'Chưa lưu kết luận phòng.'}
          </p>

          {editable && (
            <>
              <RefreshButton load={templates.load} pending={templates.pending}>
                Tải mẫu kết luận
              </RefreshButton>
              <WorkNotice error={templates.error} pending={templates.pending} />

              <CommandForm
                label="Lưu kết luận phòng"
                prepare={(form) => {
                  const body = {
                    conclusion: value(form, 'conclusion'),
                    templateCode: templates.data
                      ? optionalValue(form, 'templateCode')
                      : (record.roomConclusion.templateCode ?? undefined),
                  };

                  return () => saveConclusion(encounterId, body);
                }}
                onSuccess={() => {
                  setTemplateText(undefined);
                  chart.load();
                }}
              >
                {templates.data && (
                  <Field label="Mẫu kết luận">
                    <select
                      className={inputStyle}
                      name="templateCode"
                      defaultValue={record.roomConclusion.templateCode ?? ''}
                      onChange={(event) =>
                        setTemplateText(
                          templates.data?.find(
                            (entry) => entry.code === event.target.value,
                          )?.text,
                        )
                      }
                    >
                      <option value="">Viết kết luận riêng</option>
                      {templates.data.map((entry) => (
                        <option key={entry.code} value={entry.code}>
                          {entry.code} · {entry.text}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}

                <Narrative
                  key={templateText ?? record.roomConclusion.conclusion}
                  label="Nội dung kết luận phòng"
                  name="conclusion"
                  limit={4000}
                  value={templateText ?? record.roomConclusion.conclusion}
                />
              </CommandForm>
            </>
          )}
        </>
      )}
    </ClinicalSection>
  );
}
