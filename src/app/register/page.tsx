import Link from 'next/link';

import { PublicFormPage } from '@/components/public-form-page';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Đăng ký tài khoản' };

export default function RegisterPage() {
  return (
    <PublicFormPage title="Đăng ký tài khoản">
      <p>
        Quản trị viên xét duyệt và cấp quyền làm việc cho nhân viên bệnh viện.
      </p>

      <AuthForm registration />

      <p>
        Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
      </p>
    </PublicFormPage>
  );
}
