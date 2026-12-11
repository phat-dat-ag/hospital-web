import Link from 'next/link';

import { PublicFormPage } from '@/components/public-form-page';
import { notice } from '@/components/ui-styles';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Đăng nhập' };

type LoginPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { status } = await searchParams;
  const logoutNotice =
    status === 'logout-local'
      ? 'Đã thoát khỏi trang web. Máy chủ chưa xác nhận thu hồi phiên.'
      : undefined;

  return (
    <PublicFormPage title="Đăng nhập">
      {logoutNotice && (
        <p className={notice} role="status">
          {logoutNotice}
        </p>
      )}

      <AuthForm />

      <p>
        Chưa có tài khoản? <Link href="/register">Đăng ký</Link>
      </p>
    </PublicFormPage>
  );
}
