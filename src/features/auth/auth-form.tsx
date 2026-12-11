'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { signIn, signUp } from './actions';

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
      <div role="status" className="notice">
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
    <form action={submit} className="stack" aria-busy={pending}>
      <label>
        {registration ? 'Tên đăng nhập' : 'Tên đăng nhập hoặc email'}
        <input
          name={registration ? 'username' : 'usernameOrEmail'}
          autoComplete="username"
          required
          minLength={3}
          maxLength={100}
          aria-describedby={formErrorId}
        />
      </label>

      {registration && (
        <label>
          Email
          <input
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
        <label>
          Mật khẩu
          <input
            type="password"
            name="password"
            autoComplete={registration ? 'new-password' : 'current-password'}
            required
            minLength={8}
            maxLength={50}
            aria-describedby={passwordDescription}
          />
        </label>
        {registration && <small id="password-hint">Từ 8 đến 50 ký tự.</small>}
      </div>

      {state.error && (
        <p id="form-error" className="notice error" role="alert">
          {state.error}
          {state.requestId && <small>Mã hỗ trợ {state.requestId}</small>}
        </p>
      )}

      <button disabled={pending}>
        {pending ? 'Đang xử lý…' : submitLabel}
      </button>
    </form>
  );
}
