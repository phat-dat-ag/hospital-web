import 'server-only';

import { z } from 'zod';

import { gateway } from './gateway';

const tokens = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
});

export type Tokens = z.infer<typeof tokens>;

export const loginRequest = z.object({
  usernameOrEmail: z.string().trim().min(3).max(100),
  password: z.string().min(8).max(50),
});

export const registrationRequest = z.object({
  username: z.string().trim().min(3).max(100),
  email: z.email().max(100),
  password: z.string().min(8).max(50),
  staffApplication: z.boolean(),
});

const registered = z.object({ isActivated: z.boolean() });

export function login(body: z.infer<typeof loginRequest>) {
  return gateway('login', tokens.extend({ tokenType: z.literal('Bearer') }), {
    body,
  });
}

export function register(body: z.infer<typeof registrationRequest>) {
  return gateway('register', registered, { body });
}

export function refresh(refreshToken: string) {
  // Refresh has its own response contract and omits tokenType.
  return gateway('refresh', tokens, { body: { refreshToken } });
}

export function revoke({ accessToken, refreshToken }: Tokens) {
  return gateway('logout', z.nullish(z.never()), {
    bearer: accessToken,
    body: { refreshToken },
  });
}
