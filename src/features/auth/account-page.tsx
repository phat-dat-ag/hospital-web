import { notice, panel, supportingText } from '@/components/ui-styles';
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
      <section className={panel}>
        <h2>Thông tin phiên đăng nhập</h2>

        <dl>
          <dt className="font-[650]">Trạng thái phiên</dt>
          <dd className="m-0 mb-[0.7rem]">Đã đăng nhập</dd>

          <dt className="font-[650]">Vai trò đã xác thực</dt>
          <dd className="m-0 mb-[0.7rem]">{roleLabels[identity.role]}</dd>

          <dt className="font-[650]">Mã tài khoản</dt>
          <dd className="m-0 mb-[0.7rem] wrap-anywhere">{identity.sub}</dd>
        </dl>
      </section>

      {issue && (
        <p className={notice} role="status">
          Chưa thể kiểm tra đầy đủ quyền truy cập. Hãy tải lại trang sau.{' '}
          <small className={supportingText}>Mã hỗ trợ {issue}</small>
        </p>
      )}

      {!issue && access.length === 0 && (
        <section className={notice}>
          <h2>Chưa có không gian làm việc</h2>

          <p>{noWorkspaceMessage}</p>
        </section>
      )}
    </WorkspaceShell>
  );
}
