import { redirect } from 'next/navigation';

import { lead, panel } from '@/components/ui-styles';
import { WorkspaceShell } from '@/components/workspace-shell';
import { initialAccounts, initialSearch } from '@/features/admin/api';
import { AdminWorkbench } from '@/features/admin/workbench';
import { initialServiceGrants } from '@/features/clinical/ancillary-actions';
import { AncillaryWorkbench } from '@/features/clinical/ancillary-workbench';
import { initialDoctorWorklist } from '@/features/clinical/doctor-actions';
import { DoctorWorkbench } from '@/features/clinical/doctor-workbench';
import { CashierWorkbench } from '@/features/outpatient/cashier-workbench';
import { ReceptionWorkbench } from '@/features/outpatient/reception-workbench';
import { RoomWorkbench } from '@/features/outpatient/room-workbench';
import { PharmacyWorkbench } from '@/features/pharmacy/workbench';
import { getWorkspaceAccess } from '@/server/workspace-access';

import { findWorkspace, workspaces } from './policy';

export async function WorkspacePage({ id }: { id: string }) {
  const { access, issues } = await getWorkspaceAccess();
  const selected = findWorkspace(access, id);
  const allowed = access.map(({ id }) => id);

  if (!selected) {
    const issue = Object.entries(issues).find(
      ([workspaceId]) => workspaceId === id,
    )?.[1];

    if (!issue) {
      redirect('/access-denied');
    }

    return (
      <WorkspaceShell
        title="Chưa thể kiểm tra quyền truy cập"
        currentPage="workspace"
        allowed={allowed}
        permissionIssues={[issue]}
      >
        <a href="/account">Xem tài khoản</a>
      </WorkspaceShell>
    );
  }

  const workspace = workspaces[selected.id];
  const sectionIds: readonly string[] = selected.sections;
  const sections = Object.entries(workspace.sections)
    .filter(([sectionId]) => sectionIds.includes(sectionId))
    .map(([sectionId, section]) => ({ id: sectionId, ...section }));

  return (
    <WorkspaceShell
      title={workspace.title}
      currentPage="workspace"
      activeWorkspaceId={selected.id}
      allowed={allowed}
      sections={sections}
      permissionIssues={[...new Set(Object.values(issues))]}
    >
      <p className={lead}>{workspace.description}</p>

      <div className="grid grid-cols-1 gap-4">
        {sections.map(async (section) => (
          <section
            key={section.id}
            id={section.id}
            tabIndex={-1}
            className={panel}
          >
            <h2>{section.title}</h2>

            <p>{section.description}</p>

            {section.id === 'intake' ? (
              <ReceptionWorkbench />
            ) : section.id === 'rooms' ? (
              <RoomWorkbench />
            ) : section.id === 'payments' ? (
              <CashierWorkbench />
            ) : section.id === 'assignments' ? (
              <DoctorWorkbench initial={await initialDoctorWorklist()} />
            ) : section.id === 'services' ? (
              <AncillaryWorkbench initial={await initialServiceGrants()} />
            ) : section.id === 'prescriptions' ? (
              <PharmacyWorkbench />
            ) : section.id === 'accounts' ? (
              <AdminWorkbench
                initial={await initialAccounts()}
                initialSearch={initialSearch}
              />
            ) : (
              <span className="inline-block rounded-[0.4rem] bg-accent-soft px-[0.6rem] py-[0.3rem] text-[0.875rem] font-[650] text-accent">
                Chức năng sẽ mở ở giai đoạn sau
              </span>
            )}
          </section>
        ))}
      </div>
    </WorkspaceShell>
  );
}
