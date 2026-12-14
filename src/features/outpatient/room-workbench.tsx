'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';

import {
  encounterLabels,
  ticketLabels,
  type Doctor,
  type Room,
  type RoomTicket,
} from './contracts';

import {
  assignedRooms,
  assignRoomDoctor,
  changeRoomTicket,
  eligibleDoctors,
  readRoomQueue,
  recordRoomArrival,
  roomCommand,
  skipUnstartedRoom,
} from './room-actions';

import {
  fieldStyle,
  formStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from './work-controls';

type Queue = NonNullable<Awaited<ReturnType<typeof readRoomQueue>>['data']>;

function SkipRoomForm({
  ticket,
  disabled,
  onSkip,
}: {
  ticket: RoomTicket;
  disabled: boolean;
  onSkip: (ticket: RoomTicket, reason: FormDataEntryValue | null) => void;
}) {
  return (
    <details>
      <summary>Bỏ phòng cho số {ticket.number}</summary>

      <form
        className={formStyle}
        onSubmit={(event) => {
          event.preventDefault();
          const reason = new FormData(event.currentTarget).get('reason');

          onSkip(ticket, reason);
        }}
      >
        <label className={fieldStyle}>
          Lý do bỏ phòng
          <textarea
            className={inputStyle}
            name="reason"
            maxLength={500}
            required
            disabled={disabled}
          />
        </label>

        <button className={buttonStyles.secondary} disabled={disabled}>
          Xác nhận bỏ phòng
        </button>
      </form>
    </details>
  );
}

export function RoomWorkbench() {
  const [rooms, setRooms] = useState<Room[]>();
  const [roomId, setRoomId] = useState('');
  const [queue, setQueue] = useState<Queue>();
  const [doctors, setDoctors] = useState<Doctor[]>();
  const [message, setMessage] = useState<string>();
  const [retryCall, setRetryCall] = useState<string>();
  const { error, pending, run, setError } = useWorkRequest();

  // Read the current queue and discover rooms through scoped access.
  async function loadQueue(selected: string) {
    const result = await readRoomQueue(selected);

    if (result.error) {
      setQueue(undefined);

      return setError(result.error);
    }

    setQueue(result.data);
  }

  function loadRooms() {
    run(async () => {
      setQueue(undefined);
      setRooms(undefined);
      setRoomId('');
      setMessage(undefined);

      const result = await assignedRooms();

      if (result.error) {
        return setError(result.error);
      }

      setRooms(result.data);
    });
  }

  // Refresh the queue after mutations to reconcile with server order.
  function callNext(requestId: string) {
    run(async () => {
      setMessage(undefined);

      // A lost response may follow a committed call. Reuse its request ID
      // so the retry resolves the original call without calling again.
      setRetryCall(requestId);
      const result = await roomCommand({ roomId, requestId });

      if (!result.error?.uncertain) {
        setRetryCall(undefined);
      }

      if (result.error) {
        await loadQueue(roomId);

        return setError(result.error);
      }

      setMessage(
        result.data
          ? 'Đã gọi số ' + result.data.number + '.'
          : 'Không có số đang chờ đủ điều kiện để gọi.',
      );

      await loadQueue(roomId);
    });
  }

  function changeTicket(ticket: RoomTicket, action: 'miss' | 'recover') {
    run(
      async () => {
        setMessage(undefined);

        const result = await changeRoomTicket({
          roomId,
          ticketId: ticket.id,
          expectedChangedAt: ticket.changedAt,
          action,
        });

        await loadQueue(roomId);

        if (result.error) {
          return setError(result.error);
        }

        setMessage(
          action === 'recover'
            ? 'Đã gọi lại số ' + result.data.number + '.'
            : 'Đã ghi nhận vắng mặt cho số ' + result.data.number + '.',
        );
      },
      () => setQueue(undefined),
    );
  }

  function skipRoom(ticket: RoomTicket, reason: FormDataEntryValue | null) {
    run(
      async () => {
        setMessage(undefined);

        const result = await skipUnstartedRoom({
          encounterId: ticket.encounterId,
          reason,
        });

        await loadQueue(roomId);

        if (result.error) {
          return setError(result.error);
        }

        if (result.data.status === 'skipped') {
          setMessage('Đã bỏ phòng cho số ' + ticket.number + '.');
        }
      },
      () => setQueue(undefined),
    );
  }

  function loadDoctors() {
    run(async () => {
      const result = await eligibleDoctors();

      if (result.error) {
        return setError(result.error);
      }

      setDoctors(result.data);
    });
  }

  // Partition the server-ordered list for display.
  const current = queue?.current;
  const encounter = queue?.encounter;

  const waiting =
    queue?.tickets.filter(({ status }) => status === 'waiting') ?? [];

  const passed =
    queue?.tickets.filter(({ status }) => status === 'missed') ?? [];

  const paused =
    queue?.tickets.filter(({ status }) => status === 'paused') ?? [];

  const canAssign =
    encounter &&
    ['scheduled', 'arrived', 'in_progress'].includes(encounter.status);

  const canSkipCurrent =
    encounter &&
    !encounter.startedAt &&
    !encounter.resolvedAt &&
    (encounter.status === 'scheduled' || encounter.status === 'arrived');

  const skipDisabled = pending || !!retryCall;
  const assignedDoctor = doctors?.find(({ id }) => id === encounter?.doctorId);
  const doctorAssignment = encounter?.doctorId
    ? assignedDoctor
      ? 'Bác sĩ ' + assignedDoctor.displayName
      : 'Đã phân bác sĩ'
    : 'Chưa phân bác sĩ';

  return (
    <div className="grid gap-4">
      <div className={formStyle}>
        <button
          className={buttonStyles.secondary}
          type="button"
          disabled={pending || !!retryCall}
          onClick={loadRooms}
        >
          {rooms ? 'Tải lại phòng được phân công' : 'Tải phòng được phân công'}
        </button>

        {!!rooms?.length && (
          <label className={fieldStyle}>
            Phòng được phân công
            <select
              className={inputStyle}
              value={roomId}
              disabled={pending || !!retryCall}
              onChange={(event) => {
                const selected = event.target.value;

                setQueue(undefined);
                setMessage(undefined);
                setRoomId(selected);

                if (selected) {
                  run(() => loadQueue(selected));
                }
              }}
            >
              <option value="">Chọn phòng</option>

              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.code} · {room.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {roomId && (
          <button
            className={buttonStyles.secondary}
            type="button"
            disabled={pending}
            onClick={() =>
              run(async () => {
                setMessage(undefined);
                await loadQueue(roomId);
              })
            }
          >
            Tải lại hàng đợi
          </button>
        )}
      </div>

      {rooms?.length === 0 && (
        <p role="status">
          Không có phòng đang hoạt động được phân công cho bạn.
        </p>
      )}

      {retryCall && (
        <button
          className={buttonStyles.secondary}
          type="button"
          disabled={pending}
          onClick={() => callNext(retryCall)}
        >
          Gửi lại yêu cầu gọi số
        </button>
      )}

      {queue && (
        <>
          <div className={notice}>
            <h3>Đang phục vụ</h3>

            {current ? (
              <>
                <p>
                  Số phòng <strong>{current.number}</strong> ·{' '}
                  {current.clinicDate} · {ticketLabels[current.status]}
                </p>

                {encounter && (
                  <>
                    <p>
                      {encounterLabels[encounter.status]} · {doctorAssignment}
                    </p>

                    {canAssign && (
                      <div className="grid gap-3">
                        <button
                          className={buttonStyles.secondary}
                          type="button"
                          disabled={pending}
                          onClick={loadDoctors}
                        >
                          {doctors
                            ? 'Tải lại bác sĩ đủ điều kiện'
                            : 'Tải bác sĩ đủ điều kiện'}
                        </button>

                        {doctors?.length === 0 && (
                          <p role="status">Hiện chưa có bác sĩ đủ điều kiện.</p>
                        )}

                        {!!doctors?.length && (
                          <form
                            className={formStyle}
                            key={encounter.encounterId + encounter.updatedAt}
                            onSubmit={(event) => {
                              event.preventDefault();
                              const form = new FormData(event.currentTarget);

                              run(
                                async () => {
                                  setMessage(undefined);

                                  const result = await assignRoomDoctor({
                                    encounterId: encounter.encounterId,
                                    doctorId: form.get('doctorId'),
                                    expectedUpdatedAt: encounter.updatedAt,
                                  });

                                  await loadQueue(roomId);

                                  if (result.error) {
                                    return setError(result.error);
                                  }

                                  setMessage('Đã phân bác sĩ.');
                                },
                                () => setQueue(undefined),
                              );
                            }}
                          >
                            <label className={fieldStyle}>
                              Bác sĩ đủ điều kiện
                              <select
                                className={inputStyle}
                                name="doctorId"
                                required
                                defaultValue={assignedDoctor?.id ?? ''}
                              >
                                <option value="">Chọn bác sĩ</option>

                                {doctors.map((doctor) => (
                                  <option key={doctor.id} value={doctor.id}>
                                    {doctor.displayName}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <button
                              className={buttonStyles.primary}
                              disabled={pending}
                            >
                              Phân bác sĩ
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    {encounter.status === 'scheduled' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          className={buttonStyles.primary}
                          type="button"
                          disabled={pending || !encounter.doctorId}
                          onClick={() =>
                            run(
                              async () => {
                                setMessage(undefined);

                                const result = await recordRoomArrival(
                                  encounter.encounterId,
                                );

                                await loadQueue(roomId);

                                if (result.error) {
                                  return setError(result.error);
                                }

                                setMessage('Đã ghi nhận người bệnh có mặt.');
                              },
                              () => setQueue(undefined),
                            )
                          }
                        >
                          Ghi nhận có mặt
                        </button>

                        <button
                          className={buttonStyles.secondary}
                          type="button"
                          disabled={pending}
                          onClick={() => changeTicket(current, 'miss')}
                        >
                          Ghi nhận vắng mặt
                        </button>
                      </div>
                    )}
                  </>
                )}

                {canSkipCurrent && (
                  <SkipRoomForm
                    ticket={current}
                    disabled={skipDisabled}
                    onSkip={skipRoom}
                  />
                )}

                {!encounter && (
                  <p>
                    Chưa đồng bộ trạng thái lượt khám. Hãy tải lại hàng đợi.
                  </p>
                )}
              </>
            ) : (
              <>
                <p>Phòng đang trống.</p>

                <button
                  className={buttonStyles.primary}
                  type="button"
                  disabled={pending || !!retryCall || !waiting.length}
                  onClick={() => callNext(crypto.randomUUID())}
                >
                  Gọi người bệnh tiếp theo
                </button>
              </>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-solid border-line px-4">
              <h3>Hàng đợi thường</h3>

              {waiting.length ? (
                <ol aria-label="Các số đang chờ" className="list-none p-0">
                  {waiting.map((ticket) => (
                    <li className="py-1" key={ticket.id}>
                      Số phòng <strong>{ticket.number}</strong>
                      <SkipRoomForm
                        ticket={ticket}
                        disabled={skipDisabled}
                        onSkip={skipRoom}
                      />
                    </li>
                  ))}
                </ol>
              ) : (
                <p>Không có số đang chờ.</p>
              )}
            </div>

            <div className="rounded-lg border border-solid border-line px-4">
              <h3>Đã qua lượt</h3>

              {passed.length ? (
                <ul
                  aria-label="Các số đã qua lượt"
                  className="grid list-none gap-2 p-0"
                >
                  {passed.map((ticket) => (
                    <li
                      key={ticket.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        Số phòng <strong>{ticket.number}</strong>
                      </span>

                      <button
                        className={buttonStyles.secondary}
                        type="button"
                        disabled={pending || !!current || !!retryCall}
                        onClick={() => changeTicket(ticket, 'recover')}
                      >
                        Gọi lại số {ticket.number}
                      </button>

                      <SkipRoomForm
                        ticket={ticket}
                        disabled={skipDisabled}
                        onSkip={skipRoom}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Không có số đã qua lượt.</p>
              )}
            </div>
          </div>

          {!!paused.length && (
            <div>
              <h3>Tạm dừng</h3>

              <ul>
                {paused.map((ticket) => (
                  <li key={ticket.id}>
                    Số phòng <strong>{ticket.number}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <WorkNotice pending={pending} error={error} message={message} />
    </div>
  );
}
