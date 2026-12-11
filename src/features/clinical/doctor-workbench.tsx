'use client';

import { useState } from 'react';

import { buttonStyles } from '@/components/ui-styles';
import {
  encounterLabels,
  ticketLabels,
  type Result,
} from '@/features/outpatient/contracts';
import {
  WorkNotice,
  useWorkRequest,
} from '@/features/outpatient/work-controls';

import { type Assignment } from './contracts';
import { CommandForm, Narrative, RefreshButton, value } from './controls';
import {
  changeRoom,
  openAssignment,
  refreshDoctorWorklist,
} from './doctor-actions';
import { DoctorChart } from './doctor-chart';
import { DoctorOrders } from './doctor-orders';
import { Finalization } from './finalization';
import { Prescriptions } from './prescriptions';
import { resumeState } from './policy';

type Worklist = NonNullable<
  Awaited<ReturnType<typeof refreshDoctorWorklist>>['data']
>;
type Selection = Worklist[number];

function roomState(room: Assignment) {
  if (room.status === 'paused') {
    const state = room.awaitedResults && resumeState(room.awaitedResults);

    if (state === 'ready') {
      return 'Có thể tiếp tục';
    }

    return state === 'acknowledge'
      ? 'Tạm dừng · Cần xác nhận chỉ định đã hủy'
      : 'Tạm dừng · Đang chờ kết quả';
  }

  return room.status === 'left_during_care'
    ? 'Rời đi sau khi bắt đầu khám'
    : encounterLabels[room.status];
}

export function DoctorWorkbench({ initial }: { initial: Result<Worklist> }) {
  const [list, setList] = useState(initial.data ?? []);
  const [selected, setSelected] = useState<Selection>();
  const { error, pending, run, setError } = useWorkRequest();
  const [initialError, setInitialError] = useState(initial.error);

  function refresh() {
    run(async () => {
      setInitialError(undefined);
      const result = await refreshDoctorWorklist();

      if (result.error) {
        setError(result.error);
        return;
      }

      setList(result.data);
      setSelected((current) =>
        result.data.find((room) => room.encounterId === current?.encounterId),
      );
    });
  }

  function open(encounterId: string) {
    run(async () => {
      const result = await openAssignment(encounterId);

      if (result.error) {
        setSelected(undefined);
        setError(result.error);
        return;
      }

      if (!result.data) {
        setSelected(undefined);
        setList((current) =>
          current.filter((room) => room.encounterId !== encounterId),
        );
        setError({
          message:
            'Lượt khám này hiện không còn trong danh sách phân công của bạn.',
        });
        return;
      }

      const entry = result.data;

      setList((current) =>
        current.map((item) =>
          item.encounterId === encounterId ? entry : item,
        ),
      );
      setSelected(entry);
    });
  }

  function updateRoom(room: Assignment) {
    setSelected((current) =>
      current?.encounterId === room.encounterId
        ? { ...room, patientName: current.patientName }
        : current,
    );
    setList((current) =>
      current.map((entry) =>
        entry.encounterId === room.encounterId
          ? { ...room, patientName: entry.patientName }
          : entry,
      ),
    );
  }

  return (
    <div className="grid min-w-0 gap-3 wrap-anywhere">
      <RefreshButton load={refresh} pending={pending}>
        Tải lại phân công
      </RefreshButton>
      <WorkNotice error={error ?? initialError} pending={pending} />

      {!list.length && !initialError && (
        <p>Hiện chưa có lượt khám được phân công.</p>
      )}

      <ul className="m-0 grid list-none gap-2 p-0">
        {list.map((room) => (
          <li
            key={room.encounterId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"
          >
            <span>
              <strong>
                {room.patientName ?? 'Người bệnh phòng ' + room.room.code}
              </strong>{' '}
              · {room.room.name} · Số {room.ticket.number} · {roomState(room)}
            </span>

            <button
              type="button"
              className={buttonStyles.secondary}
              disabled={pending}
              aria-pressed={selected?.encounterId === room.encounterId}
              onClick={() => open(room.encounterId)}
            >
              Mở hồ sơ
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <RoomEncounter
          key={selected.encounterId}
          room={selected}
          onRoom={updateRoom}
          onRefresh={() => open(selected.encounterId)}
        />
      )}
    </div>
  );
}

function RoomEncounter({
  room,
  onRoom,
  onRefresh,
}: {
  room: Selection;
  onRoom: (room: Assignment) => void;
  onRefresh: () => void;
}) {
  const { encounterId, doctorId, status, ticket } = room;
  const inCare = status === 'in_progress';

  return (
    <article className="grid min-w-0 gap-4" aria-label="Hồ sơ phòng khám">
      <div className="grid gap-1">
        <h3>
          {room.patientName ?? 'Người bệnh'} · {room.room.name}
        </h3>
        <p className="m-0">
          Số phòng {ticket.number} · {ticketLabels[ticket.status]} ·{' '}
          {roomState(room)}
        </p>
        <p className="m-0 wrap-anywhere">
          <small>
            Mã hồ sơ phòng <code>{encounterId}</code> · Mã phiếu phòng{' '}
            <code>{ticket.id}</code>
          </small>
        </p>
      </div>

      {status === 'arrived' && (
        <CommandForm
          label="Bắt đầu khám"
          prepare={() => () => changeRoom(encounterId, 'start')}
          onSuccess={onRoom}
        />
      )}

      {status !== 'arrived' && (
        <>
          <DoctorChart
            encounterId={encounterId}
            doctorId={doctorId}
            editable={inCare}
          />

          <DoctorOrders room={room} onRoom={onRoom} onRefreshRoom={onRefresh} />

          <Prescriptions
            encounterId={encounterId}
            doctorId={doctorId}
            status={status}
          />
        </>
      )}

      {inCare && (
        <CommandForm
          label="Hoàn tất khám tại phòng"
          prepare={() => () => changeRoom(encounterId, 'completion')}
          onSuccess={onRoom}
        />
      )}

      {(inCare || status === 'paused') && (
        <details className="rounded-lg border border-line p-3">
          <summary>Người bệnh rời đi sau khi bắt đầu khám</summary>
          <CommandForm
            label="Ghi nhận người bệnh đã rời đi"
            replayable
            prepare={(form) => {
              const body = {
                reason: value(form, 'reason'),
                clinicalNote: value(form, 'clinicalNote'),
              };

              return () => changeRoom(encounterId, 'departure', body);
            }}
            onSuccess={onRoom}
          >
            <Narrative
              label="Lý do người bệnh rời đi"
              name="reason"
              limit={500}
            />
            <Narrative
              label="Nội dung đã khám, việc còn lại và hướng dẫn"
              name="clinicalNote"
              limit={4000}
            />
          </CommandForm>
        </details>
      )}

      <Finalization visitId={ticket.visitId} doctorId={doctorId} />
    </article>
  );
}
