import { WorkspaceShell } from '@/components/workspace-shell';
import { roles, type Role } from '@/features/workspaces/policy';
import { requireSession } from '@/server/session';
import { getWorkspaceAccess } from '@/server/workspace-access';

const roleLabels: Record<Role, string> = {
  [roles.user]: 'Tài khoản cơ bản',
  [roles.patient]: 'Người bệnh',
  [roles.staff]: 'Nhân viên',
  [roles.doctor]: 'Bác sĩ',
  [roles.admin]: 'Quản trị viên',
};

export async function AccountPage() {
  const { identity } = await requireSession();
  const { access, issue } = await getWorkspaceAccess();
  const noWorkspaceMessage =
    identity.role === roles.patient
      ? 'Cổng người bệnh đang được chuẩn bị.'
      : 'Nếu bạn là nhân viên bệnh viện, hãy liên hệ quản trị viên để được xét duyệt và cấp quyền phù hợp.';

  return (
    <WorkspaceShell
      title="Tài khoản"
      currentPage="account"
      allowed={access.map(({ id }) => id)}
    >
      <section className="panel">
        <h2>Thông tin phiên đăng nhập</h2>

        <dl>
          <dt>Trạng thái phiên</dt>
          <dd>Đã đăng nhập</dd>

          <dt>Vai trò đã xác thực</dt>
          <dd>{roleLabels[identity.role]}</dd>

          <dt>Mã tài khoản</dt>
          <dd className="account-id">{identity.sub}</dd>
        </dl>
      </section>

      {issue && (
        <p className="notice" role="status">
          Chưa thể kiểm tra đầy đủ quyền truy cập. Hãy tải lại trang sau.{' '}
          <small>Mã hỗ trợ {issue}</small>
        </p>
      )}

      {!issue && access.length === 0 && (
        <section className="notice">
          <h2>Chưa có không gian làm việc</h2>

          <p>{noWorkspaceMessage}</p>
        </section>
      )}
    </WorkspaceShell>
  );
}
