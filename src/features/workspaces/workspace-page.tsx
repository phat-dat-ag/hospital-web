import { redirect } from 'next/navigation';

import { WorkspaceShell } from '@/components/workspace-shell';
import { getWorkspaceAccess } from '@/server/workspace-access';

import { findWorkspace, workspaces } from './policy';

export async function WorkspacePage({ id }: { id: string }) {
  const { access, issue } = await getWorkspaceAccess();
  const selected = findWorkspace(access, id);

  if (!selected) redirect(issue ? '/account' : '/access-denied');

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
      allowed={access.map(({ id }) => id)}
      sections={sections}
    >
      <p className="lead">{workspace.description}</p>

      <div className="section-grid">
        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            tabIndex={-1}
            className="panel"
          >
            <h2>{section.title}</h2>

            <p>{section.description}</p>

            <span className="status">Chức năng sẽ mở ở giai đoạn sau</span>
          </section>
        ))}
      </div>
    </WorkspaceShell>
  );
}
