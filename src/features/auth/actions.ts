'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getConfig } from '@/server/config';
import { GatewayError } from '@/server/gateway';
import { endSession, startSession } from '@/server/session';
import {
  login,
  loginRequest,
  register,
  registrationRequest,
} from '@/server/user-api';

import type { AuthFormState } from './form-state';

const messages: Record<string, string> = {
  USER_INVALID_CREDENTIALS: 'Tên đăng nhập, email hoặc mật khẩu chưa đúng.',
  USER_ACCOUNT_NOT_ACTIVATED:
    'Tài khoản chưa kích hoạt. Vui lòng liên hệ quản trị viên.',
  USER_EMAIL_ALREADY_EXISTS: 'Email này đã được sử dụng.',
  USER_USERNAME_ALREADY_EXISTS: 'Tên đăng nhập này đã được sử dụng.',
};

async function isSameOrigin() {
  return (
    (await headers()).get('origin') === new URL(getConfig().WEB_ORIGIN).origin
  );
}

function formError(error: unknown): AuthFormState {
  if (error instanceof GatewayError) {
    const message = Object.hasOwn(messages, error.code)
      ? messages[error.code]
      : undefined;
    const fallbackMessage =
      error.status === 400
        ? 'Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.'
        : 'Hiện không thể xử lý yêu cầu. Vui lòng thử lại sau.';

    return {
      error: message ?? fallbackMessage,
      requestId: error.requestId,
    };
  }

  return { error: 'Không thể xác thực phiên đăng nhập. Vui lòng thử lại sau.' };
}

export async function signIn(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  if (!(await isSameOrigin())) return { error: 'Yêu cầu không hợp lệ.' };

  const result = loginRequest.safeParse({
    usernameOrEmail: form.get('usernameOrEmail'),
    password: form.get('password'),
  });

  if (!result.success) {
    return { error: 'Vui lòng kiểm tra tên đăng nhập và mật khẩu.' };
  }

  try {
    await startSession(await login(result.data));
  } catch (error) {
    return formError(error);
  }

  redirect('/work');
}

export async function signUp(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  if (!(await isSameOrigin())) return { error: 'Yêu cầu không hợp lệ.' };

  const result = registrationRequest.safeParse({
    username: form.get('username'),
    email: form.get('email'),
    password: form.get('password'),
    staffApplication: form.get('staffApplication') === 'on',
  });

  if (!result.success) {
    return { error: 'Vui lòng kiểm tra tên đăng nhập, email và mật khẩu.' };
  }

  try {
    const account = await register(result.data);

    return { registered: account.isActivated ? 'active' : 'inactive' };
  } catch (error) {
    return formError(error);
  }
}

export async function signOut() {
  if (!(await isSameOrigin())) return;

  const revoked = await endSession();

  redirect(revoked ? '/login' : '/login?status=logout-local');
}
