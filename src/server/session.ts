import 'server-only';

import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { getConfig } from './config';
import { refresh, revoke, type Tokens } from './user-api';
import { verifyIdentity } from './user-identity';

const sessionDurationSeconds = 8 * 60 * 60;
const maxSessions = 5000;
const refreshBufferMs = 5000;

async function authenticate(tokens: Tokens) {
  const identity = await verifyIdentity(tokens.accessToken);
  const accessExpiresAt = Math.min(
    identity.exp * 1000,
    Date.now() + tokens.expiresIn * 1000,
  );

  return { tokens, identity, accessExpiresAt };
}

type Authenticated = Awaited<ReturnType<typeof authenticate>>;
type Session = {
  expiresAt: number;
  current: Authenticated;
  rotation?: Promise<Authenticated>;
};

// Route bundles in this deployment share one Node.js process.
declare global {
  var hospitalWebSessions: Map<string, Session> | undefined;
}

const sessions = (globalThis.hospitalWebSessions ??= new Map<
  string,
  Session
>());

function cookieOptions() {
  const secure = new URL(getConfig().WEB_ORIGIN).protocol === 'https:';

  return {
    name: secure ? '__Host-hospital-session' : 'hospital-session',
    secure,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
  };
}

export async function startSession(tokens: Tokens) {
  const current = await authenticate(tokens);
  const jar = await cookies();
  const options = cookieOptions();
  const oldId = jar.get(options.name)?.value;

  if (oldId) await endSession();

  for (const [id, session] of sessions) {
    if (session.expiresAt <= Date.now()) sessions.delete(id);
  }

  if (sessions.size >= maxSessions) throw new Error('Session capacity reached');

  const id = randomBytes(32).toString('base64url');
  sessions.set(id, {
    current,
    expiresAt: Date.now() + sessionDurationSeconds * 1000,
  });
  jar.set({ ...options, value: id, maxAge: sessionDurationSeconds });
}

function rotate(session: Session) {
  session.rotation ??= refresh(session.current.tokens.refreshToken)
    .then(authenticate)
    .then((current) => {
      if (current.identity.sub !== session.current.identity.sub) {
        throw new Error('Session identity changed');
      }

      session.current = current;

      return current;
    })
    .finally(() => {
      session.rotation = undefined;
    });

  return session.rotation;
}

export const getSession = cache(async () => {
  const id = (await cookies()).get(cookieOptions().name)?.value;
  const session = id && sessions.get(id);

  if (!id || !session) return null;

  if (session.expiresAt <= Date.now()) {
    sessions.delete(id);

    return null;
  }

  if (session.current.accessExpiresAt > Date.now() + refreshBufferMs) {
    return session.current;
  }

  try {
    const current = await rotate(session);

    return sessions.get(id) === session ? current : null;
  } catch {
    // A dropped response may have committed rotation. Discard the spent pair.
    sessions.delete(id);

    return null;
  }
});

export async function requireSession() {
  const session = await getSession();

  if (!session) redirect('/login');

  return session;
}

export async function endSession() {
  const jar = await cookies();
  const options = cookieOptions();
  const id = jar.get(options.name)?.value;

  jar.set({ ...options, value: '', maxAge: 0 });

  const session = id && sessions.get(id);

  if (!id || !session) return true;

  sessions.delete(id);

  try {
    const current = session.rotation
      ? await session.rotation
      : session.current.accessExpiresAt <= Date.now() + refreshBufferMs
        ? await rotate(session)
        : session.current;

    await revoke(current.tokens);

    return true;
  } catch {
    return false;
  }
}
