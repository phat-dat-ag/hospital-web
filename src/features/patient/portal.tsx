import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { buttonStyles, errorNotice, panel } from '@/components/ui-styles';
import { WorkspaceShell } from '@/components/workspace-shell';
import {
  findWorkspace,
  workspacePath,
  workspaces,
} from '@/features/workspaces/policy';
import { GatewayError } from '@/server/gateway';

import {
  readPatientHistory,
  readPatientSummary,
  type PatientProfile,
  type PatientVisit,
} from '@/server/patient-api';

import { requireSession } from '@/server/session';
import { getWorkspaceAccess } from '@/server/workspace-access';

const portalPath = workspacePath('patient');
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const statuses: Record<PatientVisit['status'], string> = {
  open: 'Chưa kết thúc',
  finalized: 'Đã ký kết luận',
  administratively_closed: 'Đóng hành chính',
  scheduled: 'Đã lên lịch',
  arrived: 'Đã tiếp nhận',
  in_progress: 'Đang khám',
  paused: 'Tạm dừng khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
  skipped: 'Bỏ qua phòng khám',
  left_during_care: 'Đã rời khi đang khám',
};

const outcomes = {
  completed_care: 'Đã hoàn tất chăm sóc',
  incomplete_care: 'Chăm sóc chưa hoàn tất',
};

const sexLabels = {
  female: 'Nữ',
  male: 'Nam',
  intersex: 'Liên giới tính',
  unknown: 'Chưa xác định',
};

const sections = Object.entries(workspaces.patient.sections).map(
  ([id, section]) => ({ id, title: section.title }),
);

function dateLabel(value: string) {
  return dateFormat.format(new Date(value + 'T00:00:00Z'));
}

function historyPath(page: number) {
  return page === 0
    ? portalPath + '#history'
    : `${portalPath}?page=${page}#history`;
}

async function patientAccess() {
  const access = await getWorkspaceAccess();

  if (!findWorkspace(access.access, 'patient') && !access.issues.patient) {
    redirect('/access-denied');
  }

  return access;
}

async function loadRecord<T>(read: () => Promise<T>) {
  try {
    return { data: await read() };
  } catch (error) {
    if (!(error instanceof GatewayError)) {
      throw error;
    }

    if (error.status === 401 || error.status === 403) {
      redirect('/access-denied');
    }

    if (error.status === 404 && error.code === 'RESOURCE_NOT_FOUND') {
      notFound();
    }

    return { requestId: error.requestId };
  }
}

function PortalShell({
  title,
  showSections = false,
  issue,
  children,
}: {
  title: string;
  showSections?: boolean;
  issue?: string;
  children?: ReactNode;
}) {
  return (
    <WorkspaceShell
      title={title}
      currentPage="workspace"
      activeWorkspaceId={issue ? undefined : 'patient'}
      allowed={issue ? [] : ['patient']}
      sections={showSections && !issue ? sections : []}
      permissionIssues={issue ? [issue] : []}
    >
      {children}
    </WorkspaceShell>
  );
}

function ReadError({ href, requestId }: { href: string; requestId: string }) {
  return (
    <div className={errorNotice} role="alert">
      <p>Chưa thể tải thông tin lượt khám. Mã hỗ trợ {requestId}</p>

      <a href={href}>Thử lại</a>
    </div>
  );
}

function Profile({ profile }: { profile: PatientProfile }) {
  const fullName = [profile.familyName, profile.givenName]
    .filter(Boolean)
    .join(' ');

  return (
    <section id="profile" tabIndex={-1} className={panel}>
      <h2>Hồ sơ người bệnh</h2>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="font-semibold">Họ và tên</dt>
          <dd className="m-0 wrap-anywhere">{fullName}</dd>
        </div>

        <div>
          <dt className="font-semibold">Ngày sinh</dt>
          <dd className="m-0">
            {profile.dateOfBirth
              ? dateLabel(profile.dateOfBirth)
              : 'Chưa cập nhật'}
          </dd>
        </div>

        <div>
          <dt className="font-semibold">Giới tính khi sinh</dt>
          <dd className="m-0">
            {profile.sexAtBirth
              ? sexLabels[profile.sexAtBirth]
              : 'Chưa cập nhật'}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function VisitStatus({ visit }: { visit: PatientVisit }) {
  return (
    <>
      <p className="my-1">{statuses[visit.status]}</p>

      {visit.clinicalOutcome && (
        <p className="my-1 font-semibold">{outcomes[visit.clinicalOutcome]}</p>
      )}
    </>
  );
}

export async function PatientPortal({ page }: { page: number }) {
  const { patientProfile, issues } = await patientAccess();

  if (!patientProfile) {
    return (
      <PortalShell title={workspaces.patient.title} issue={issues.patient} />
    );
  }

  const { tokens } = await requireSession();
  const { data, requestId } = await loadRecord(() =>
    readPatientHistory(tokens.accessToken, page),
  );

  return (
    <PortalShell title={workspaces.patient.title} showSections>
      <div className="grid gap-4">
        <Profile profile={patientProfile} />

        <section id="history" tabIndex={-1} className={panel}>
          <h2>Lịch sử khám</h2>

          {requestId && (
            <ReadError href={historyPath(page)} requestId={requestId} />
          )}

          {data && data.items.length === 0 && (
            <p>
              {page === 0
                ? 'Bạn chưa có lượt khám.'
                : 'Trang này không có lượt khám.'}
            </p>
          )}

          {data && data.items.length > 0 && (
            <ul className="m-0 list-none divide-y divide-line p-0">
              {data.items.map((visit) => (
                <li key={visit.visitId} className="py-3">
                  <a
                    href={`${portalPath}/visits/${visit.visitId}`}
                    className="font-semibold"
                  >
                    Xem lượt khám ngày{' '}
                    <time dateTime={visit.visitDate}>
                      {dateLabel(visit.visitDate)}
                    </time>
                  </a>

                  <VisitStatus visit={visit} />
                </li>
              ))}
            </ul>
          )}

          {data && (page > 0 || data.hasNext) && (
            <nav
              className="mt-4 flex flex-wrap items-center gap-3"
              aria-label="Phân trang lịch sử khám"
            >
              {page > 0 && (
                <a
                  className={buttonStyles.secondary}
                  href={historyPath(page - 1)}
                >
                  Trang trước
                </a>
              )}

              <span>Trang {page + 1}</span>

              {data.hasNext && (
                <a
                  className={buttonStyles.secondary}
                  href={historyPath(page + 1)}
                >
                  Trang sau
                </a>
              )}
            </nav>
          )}
        </section>
      </div>
    </PortalShell>
  );
}

export async function PatientVisitPage({ visitId }: { visitId: string }) {
  const { patientProfile, issues } = await patientAccess();

  if (!patientProfile) {
    return <PortalShell title="Tóm tắt lượt khám" issue={issues.patient} />;
  }

  if (!z.uuid().safeParse(visitId).success) {
    notFound();
  }

  const { tokens } = await requireSession();
  const { data, requestId } = await loadRecord(() =>
    readPatientSummary(tokens.accessToken, visitId),
  );

  return (
    <PortalShell title="Tóm tắt lượt khám">
      <p>
        <a href={historyPath(0)}>Về lịch sử khám</a>
      </p>

      {requestId && (
        <ReadError
          href={`${portalPath}/visits/${visitId}`}
          requestId={requestId}
        />
      )}

      {data && (
        <div className="grid gap-4">
          <section className={panel}>
            <h2>Thông tin lượt khám</h2>

            <time dateTime={data.visit.visitDate}>
              {dateLabel(data.visit.visitDate)}
            </time>

            <VisitStatus visit={data.visit} />

            {data.visit.status === 'administratively_closed' && (
              <p>Lượt khám đã kết thúc theo thủ tục hành chính.</p>
            )}
          </section>

          {data.rooms.length > 0 && (
            <section className={panel}>
              <h2>Phòng khám</h2>

              <ul>
                {data.rooms.map((room, index) => (
                  <li key={room.name + ':' + index}>
                    {room.name} · {statuses[room.status]}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={panel}>
            <h2>Kết luận chung đã ký</h2>

            {data.signedConclusion ? (
              <p className="whitespace-pre-wrap wrap-anywhere">
                {data.signedConclusion}
              </p>
            ) : (
              <p>Chưa có kết luận chung đã ký cho lượt khám này.</p>
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
