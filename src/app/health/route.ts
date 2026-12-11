import { getConfig } from '@/server/config';

export function GET() {
  try {
    getConfig();

    return Response.json({ status: 'UP' });
  } catch {
    return Response.json({ status: 'DOWN' }, { status: 503 });
  }
}
