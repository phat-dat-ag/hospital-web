import 'server-only';

import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';

import { roles } from '@/features/workspaces/policy';

import { getConfig } from './config';

const claims = z.object({
  sub: z.uuid(),
  exp: z.number().int().positive(),
  role: z.literal(Object.values(roles)),
});

let publicKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

export async function verifyIdentity(accessToken: string) {
  const config = getConfig();

  publicKeys ??= createRemoteJWKSet(new URL(config.USER_JWKS_URL), {
    timeoutDuration: 5000,
  });

  const { payload } = await jwtVerify(accessToken, publicKeys, {
    issuer: config.USER_JWT_ISSUER,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'iat', 'exp', 'role'],
  });

  return claims.parse(payload);
}
