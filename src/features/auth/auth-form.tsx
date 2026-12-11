'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import {
  buttonStyles,
  errorNotice,
  notice,
  supportingText,
} from '@/components/ui-styles';

import { signIn, signUp } from './actions';

const labelStyle = 'grid gap-[0.3rem] font-semibold';
const inputStyle =
  'min-h-11 w-full rounded-[0.4rem] border border-solid border-muted ' +
  'px-[0.65rem] py-2 text-ink [font:inherit]';

export function AuthForm({ registration = false }: { registration?: boolean }) {
  const [state, submit, pending] = useActionState(
    registration ? signUp : signIn,
    {},
  );

  if (state.registered) {
    const registrationMessage =
      state.registered === 'active'
        ? 'Tài khoản đã được tạo và kích hoạt.'
        : 'Tài khoản đã được tạo, đang chờ kích hoạt.';

    return (
      <div role="status" className={notice}>
        <strong>{registrationMessage}</strong>

        <p>
          Để làm việc tại bệnh viện, hãy liên hệ quản trị viên để được xét duyệt
          và cấp quyền phù hợp.
        </p>

        <Link href="/login">Đến trang đăng nhập</Link>
      </div>
    );
  }

  const formErrorId = state.error ? 'form-error' : undefined;
  const passwordDescription =
    [registration && 'password-hint', formErrorId].filter(Boolean).join(' ') ||
    undefined;
  const submitLabel = registration ? 'Đăng ký' : 'Đăng nhập';

  return (
    <form action={submit} className="my-4 grid gap-4" aria-busy={pending}>
      <label className={labelStyle}>
        {registration ? 'Tên đăng nhập' : 'Tên đăng nhập hoặc email'}
        <input
          className={inputStyle}
          name={registration ? 'username' : 'usernameOrEmail'}
          autoComplete="username"
          required
          minLength={3}
          maxLength={100}
          aria-describedby={formErrorId}
        />
      </label>

      {registration && (
        <label className={labelStyle}>
          Email
          <input
            className={inputStyle}
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={100}
            aria-describedby={formErrorId}
          />
        </label>
      )}

      <div>
        <label className={labelStyle}>
          Mật khẩu
          <input
            className={inputStyle}
            type="password"
            name="password"
            autoComplete={registration ? 'new-password' : 'current-password'}
            required
            minLength={8}
            maxLength={50}
            aria-describedby={passwordDescription}
          />
        </label>
        {registration && (
          <small id="password-hint" className={supportingText}>
            Từ 8 đến 50 ký tự.
          </small>
        )}
      </div>

      {registration && (
        <label>
          <input type="checkbox" name="staffApplication" /> Đăng ký tài khoản
          nhân viên để quản trị viên xét duyệt
        </label>
      )}

      {state.error && (
        <p id="form-error" className={errorNotice} role="alert">
          {state.error}
          {state.requestId && (
            <small className={supportingText}>
              Mã hỗ trợ {state.requestId}
            </small>
          )}
        </p>
      )}

      <button className={buttonStyles.primary} disabled={pending}>
        {pending ? 'Đang xử lý…' : submitLabel}
      </button>
    </form>
  );
}
