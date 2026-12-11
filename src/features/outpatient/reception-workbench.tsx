'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';

import {
  categories,
  category,
  lane,
  lanes,
  ticketLabels,
  type Lane,
  type Patient,
  type ReceptionTicket,
  type Room,
  type Visit,
} from './contracts';

import {
  createReceptionPatient,
  identifyPatient,
  receptionCommand,
  receptionReadback,
  registerReceptionVisit,
  registrationRooms,
} from './reception-actions';

import {
  fieldStyle,
  formStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from './work-controls';

type TicketCommand = {
  action: 'issue' | 'call';
  queue: Lane;
  requestId: string;
};

type Registration = {
  ticketId: string;
  patientId: string;
  paymentCategory: FormDataEntryValue | null;
  roomIds: FormDataEntryValue[];
};

export function ReceptionWorkbench() {
  const [queue, setQueue] = useState<Lane>('BHYT');
  const [issued, setIssued] = useState<ReceptionTicket>();
  const [called, setCalled] = useState<ReceptionTicket>();
  const [patient, setPatient] = useState<Patient>();
  const [visit, setVisit] = useState<Visit>();
  const [rooms, setRooms] = useState<Room[]>();
  const [message, setMessage] = useState<string>();
  const [retry, setRetry] = useState<TicketCommand>();
  const [registrationRetry, setRegistrationRetry] = useState<Registration>();
  const { error, pending, run, setError } = useWorkRequest();

  async function loadRooms() {
    const result = await registrationRooms();

    if (result.error) {
      return setError(result.error);
    }

    setRooms(result.data);
  }

  function submitTicket(command: TicketCommand) {
    run(async () => {
      setMessage(undefined);
      setRetry(command);

      const result = await receptionCommand(command);

      if (result.error) {
        if (!result.error.uncertain) {
          setRetry(undefined);
        }

        return setError(result.error);
      }

      setRetry(undefined);

      if (!result.data) {
        return setMessage('Luồng này hiện không có số đang chờ.');
      }

      if (command.action === 'issue') {
        return setIssued(result.data);
      }

      setCalled(result.data);

      if (issued?.id === result.data.id) {
        setIssued(result.data);
      }

      setPatient(undefined);
      setVisit(undefined);
      setRegistrationRetry(undefined);

      if (!rooms && result.data.status === 'serving') {
        await loadRooms();
      }
    });
  }

  function submitRegistration(registration: Registration) {
    run(async () => {
      setMessage(undefined);
      setRegistrationRetry(registration);

      const result = await registerReceptionVisit(registration);

      if (!result.error?.uncertain) {
        setRegistrationRetry(undefined);
      }

      if (result.error) {
        return setError(result.error);
      }

      setVisit(result.data);
    });
  }

  const working = called?.status === 'serving' && !visit && called;
  const allowedCategories =
    called?.queue === 'PRIORITY'
      ? category.options
      : [called?.queue === 'BHYT' ? ('BHYT' as const) : ('SERVICE' as const)];

  const visitHandoff =
    visit &&
    called &&
    (visit.intakeStatus === 'awaiting_payment' ? (
      <>
        Chờ thanh toán. Hướng dẫn người bệnh đến quầy thu ngân và cung cấp MRN{' '}
        <strong className="wrap-anywhere">
          {patient?.medicalRecordNumber}
        </strong>
        .
      </>
    ) : (
      'Đã thanh toán. Hướng dẫn người bệnh đến các phòng theo số đã cấp.'
    ));

  return (
    <div className="grid gap-4">
      <div className={formStyle}>
        <label className={fieldStyle}>
          Luồng tiếp đón
          <select
            className={inputStyle}
            value={queue}
            disabled={pending || !!retry}
            onChange={(event) => setQueue(lane.parse(event.target.value))}
          >
            {lane.options.map((option) => (
              <option key={option} value={option}>
                {lanes[option]}
              </option>
            ))}
          </select>
        </label>

        <button
          className={buttonStyles.primary}
          type="button"
          disabled={pending || !!retry}
          onClick={() =>
            submitTicket({
              action: 'issue',
              queue,
              requestId: crypto.randomUUID(),
            })
          }
        >
          Cấp số
        </button>

        <button
          className={buttonStyles.secondary}
          type="button"
          disabled={pending || !!retry}
          onClick={() =>
            submitTicket({
              action: 'call',
              queue,
              requestId: crypto.randomUUID(),
            })
          }
        >
          Gọi số tiếp theo
        </button>

        {retry && (
          <button
            className={buttonStyles.secondary}
            type="button"
            disabled={pending}
            onClick={() => submitTicket(retry)}
          >
            Thử lại yêu cầu cấp hoặc gọi số
          </button>
        )}
      </div>

      {issued && (
        <p className="m-0" role="status">
          Số tiếp đón vừa cấp <strong>{issued.number}</strong> ·{' '}
          {lanes[issued.queue]} · {ticketLabels[issued.status]}
        </p>
      )}

      {called && (
        <p className="m-0" role="status">
          Số tiếp đón đang xử lý <strong>{called.number}</strong> ·{' '}
          {lanes[called.queue]} · {ticketLabels[called.status]}
        </p>
      )}

      {working && (
        <>
          <form
            className={formStyle}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);

              run(async () => {
                setMessage(undefined);
                setPatient(undefined);

                const result = await identifyPatient({
                  ticketId: working.id,
                  type: form.get('identifierType'),
                  value: form.get('identifierValue'),
                });

                if (result.error) {
                  return setError(result.error);
                }

                setPatient(result.data);
              });
            }}
          >
            <label className={fieldStyle}>
              Loại giấy tờ hoặc mã
              <select
                className={inputStyle}
                name="identifierType"
                defaultValue="CCCD"
              >
                <option value="CCCD">CCCD</option>
                <option value="BHYT">Số BHYT</option>
                <option value="MRN">Mã người bệnh (MRN)</option>
              </select>
            </label>

            <label className={fieldStyle}>
              Số hoặc mã chính xác
              <input
                className={inputStyle}
                name="identifierValue"
                required
                maxLength={256}
                autoComplete="off"
              />
            </label>

            <button
              className={buttonStyles.primary}
              disabled={pending || !!registrationRetry}
            >
              Tìm người bệnh
            </button>
          </form>

          {!patient && (
            <details>
              <summary className="cursor-pointer font-semibold">
                Tạo hồ sơ khi người bệnh chưa có CCCD và BHYT
              </summary>

              <form
                className={'mt-3 ' + formStyle}
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);

                  run(async () => {
                    setMessage(undefined);

                    const result = await createReceptionPatient({
                      ticketId: working.id,
                      givenName: form.get('givenName'),
                      familyName: form.get('familyName') || undefined,
                      dateOfBirth: form.get('dateOfBirth') || undefined,
                    });

                    if (result.error) {
                      return setError(
                        result.error.uncertain
                          ? {
                              ...result.error,
                              message:
                                'Chưa xác nhận được việc tạo hồ sơ. Hãy đối chiếu với bệnh viện trước khi tạo lại để tránh trùng hồ sơ.',
                            }
                          : result.error,
                      );
                    }

                    setPatient(result.data);
                  });
                }}
              >
                <label className={fieldStyle}>
                  Họ và tên đệm
                  <input
                    className={inputStyle}
                    name="familyName"
                    maxLength={100}
                  />
                </label>

                <label className={fieldStyle}>
                  Tên
                  <input
                    className={inputStyle}
                    name="givenName"
                    required
                    maxLength={100}
                  />
                </label>

                <label className={fieldStyle}>
                  Ngày sinh
                  <input
                    className={inputStyle}
                    name="dateOfBirth"
                    type="date"
                  />
                </label>

                <button className={buttonStyles.secondary} disabled={pending}>
                  Tạo hồ sơ
                </button>
              </form>
            </details>
          )}

          {patient && (
            <div className="min-w-0">
              <p role="status">
                Người bệnh{' '}
                <strong>
                  {[patient.familyName, patient.givenName]
                    .filter(Boolean)
                    .join(' ')}
                </strong>
                {patient.dateOfBirth && <> · {patient.dateOfBirth}</>}
                <br />
                Mã người bệnh (MRN){' '}
                <strong className="wrap-anywhere">
                  {patient.medicalRecordNumber}
                </strong>
              </p>

              {rooms?.length ? (
                <form
                  key={patient.id}
                  className="grid gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    const roomIds = form.getAll('roomIds');

                    if (roomIds.length < 1 || roomIds.length > 50) {
                      return setError({
                        message: 'Hãy chọn từ 1 đến 50 phòng khám.',
                      });
                    }

                    if (registrationRetry) {
                      return;
                    }

                    submitRegistration({
                      ticketId: working.id,
                      patientId: patient.id,
                      paymentCategory: form.get('paymentCategory'),
                      roomIds,
                    });
                  }}
                >
                  <label className={fieldStyle}>
                    Diện thanh toán
                    <select
                      className={inputStyle}
                      name="paymentCategory"
                      disabled={pending || !!registrationRetry}
                    >
                      {allowedCategories.map((option) => (
                        <option key={option} value={option}>
                          {categories[option]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <fieldset
                    className="m-0 min-w-0 rounded-lg border border-solid border-line"
                    disabled={pending || !!registrationRetry}
                  >
                    <legend>Phòng khám</legend>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {rooms.map((room) => (
                        <label
                          key={room.id}
                          className="flex items-center gap-2 py-1"
                        >
                          <input
                            type="checkbox"
                            name="roomIds"
                            value={room.id}
                          />
                          {room.code} · {room.name}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  {registrationRetry ? (
                    <button
                      className={buttonStyles.primary}
                      type="button"
                      disabled={pending}
                      onClick={() => submitRegistration(registrationRetry)}
                    >
                      Gửi lại cùng đăng ký
                    </button>
                  ) : (
                    <button className={buttonStyles.primary} disabled={pending}>
                      Đăng ký lượt khám
                    </button>
                  )}
                </form>
              ) : (
                <>
                  <p>
                    {rooms
                      ? 'Không có phòng khám khả dụng.'
                      : 'Chưa tải được phòng khám.'}
                  </p>

                  <button
                    className={buttonStyles.secondary}
                    disabled={pending}
                    type="button"
                    onClick={() => run(loadRooms)}
                  >
                    Tải danh sách phòng
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {visit && called && (
        <div className={notice}>
          <h3>Lượt khám đã đăng ký</h3>

          <p className="wrap-anywhere">
            Mã lượt khám <strong>{visit.id}</strong>
          </p>

          <ul>
            {visit.rooms.map((entry) => (
              <li key={entry.room.id}>
                {entry.room.code} · {entry.room.name}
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

          <p>{visitHandoff}</p>

          <button
            className={buttonStyles.secondary}
            disabled={pending}
            type="button"
            onClick={() =>
              run(async () => {
                const result = await receptionReadback({
                  ticketId: called.id,
                  visitId: visit.id,
                });

                if (result.error) {
                  return setError(result.error);
                }

                setCalled(result.data.ticket);

                if (issued?.id === result.data.ticket.id) {
                  setIssued(result.data.ticket);
                }

                setVisit(result.data.visit);
              })
            }
          >
            Kiểm tra trạng thái thanh toán
          </button>
        </div>
      )}

      <WorkNotice error={error} pending={pending} message={message} />
    </div>
  );
}
