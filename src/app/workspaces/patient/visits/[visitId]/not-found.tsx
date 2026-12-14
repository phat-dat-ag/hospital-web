import { WorkspaceShell } from '@/components/workspace-shell';
import { workspacePath } from '@/features/workspaces/policy';

export default function VisitNotFound() {
  return (
    <WorkspaceShell
      title="Không tìm thấy lượt khám"
      currentPage="workspace"
      activeWorkspaceId="patient"
      allowed={['patient']}
    >
      <p>Không có tóm tắt cho lượt khám này trong lịch sử của bạn.</p>

      <a href={workspacePath('patient') + '#history'}>Về lịch sử khám</a>
    </WorkspaceShell>
  );
}
