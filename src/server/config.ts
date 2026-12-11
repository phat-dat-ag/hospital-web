import 'server-only';

import { z } from 'zod';

const httpUrl = z.url({ protocol: /^https?$/ }).refine((value) => {
  const url = new URL(value);

  return !url.username && !url.password && !url.search && !url.hash;
});

const origin = httpUrl.refine((value) => new URL(value).pathname === '/');
const webOrigin = origin.refine((value) => {
  const url = new URL(value);

  return (
    url.protocol === 'https:' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  );
});

const schema = z.object({
  GATEWAY_BASE_URL: origin,
  USER_JWKS_URL: httpUrl,
  USER_JWT_ISSUER: z.string().trim().min(1),
  WEB_ORIGIN: webOrigin,
});

let configuration: z.infer<typeof schema> | undefined;

export function getConfig() {
  if (configuration) return configuration;

  const result = schema.safeParse(process.env);

  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join('.'));

    throw new Error(
      'Invalid Hospital Web configuration (' + names.join(', ') + ')',
    );
  }

  configuration = result.data;

  return configuration;
}
