import { WorkspaceShell } from '@/components/workspace-shell';
import { getWorkspaceAccess } from '@/server/workspace-access';

export const metadata = { title: 'Truy cập bị từ chối' };

export default async function AccessDeniedPage() {
  const { access } = await getWorkspaceAccess();

  return (
    <WorkspaceShell
      title="Truy cập bị từ chối"
      currentPage="access-denied"
      allowed={access.map(({ id }) => id)}
    >
      <p>
        Bạn chưa có quyền truy cập không gian này. Hãy kiểm tra quyền của tài
        khoản hoặc liên hệ quản trị viên.
      </p>

      <a href="/account">Xem tài khoản</a>
    </WorkspaceShell>
  );
}
