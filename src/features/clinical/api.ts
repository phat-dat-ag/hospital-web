import 'server-only';

import { z } from 'zod';

import { collectPages, pageQuery } from '@/features/outpatient/access';
import { id } from '@/features/outpatient/contracts';
import { gateway } from '@/server/gateway';

const hospital = '/api/v1/hospital';
export const outpatient = hospital + '/outpatient';

export const chartPath = (encounterId: string) =>
  hospital + '/encounters/' + encounterId;
export const roomPath = (encounterId: string) =>
  outpatient + '/room-encounters/' + encounterId;
export const visitPath = (visitId: string) => outpatient + '/visits/' + visitId;
export const servicePath = (serviceId: string) =>
  outpatient + '/ancillary/services/' + serviceId;

export function hospitalApi(bearer: string) {
  function read<T>(
    path: string,
    schema: z.ZodType<T>,
    query?: URLSearchParams,
  ) {
    return gateway({ path, method: 'GET' }, schema, { bearer, query });
  }

  function write<T>(
    method: 'POST' | 'PUT' | 'PATCH',
    path: string,
    schema: z.ZodType<T>,
    body?: object,
    idempotencyKey?: string,
  ) {
    return gateway({ path, method }, schema, { bearer, body, idempotencyKey });
  }

  function cursor<T>(
    path: string,
    schema: z.ZodType<T>,
    key: (item: T) => string,
  ) {
    return collectPages(async (after?: string) => {
      const items = await read(path, z.array(schema), pageQuery(100, after));
      const last = items.at(-1);

      return {
        items,
        nextCursor: items.length === 100 && last ? key(last) : undefined,
      };
    });
  }

  async function pages<T>(path: string, schema: z.ZodType<T>, search?: string) {
    const items: T[] = [];
    const pageSchema = z.object({
      items: z.array(schema),
      hasNext: z.boolean(),
    });

    for (let page = 0; ; page++) {
      const query = new URLSearchParams({ page: String(page), size: '50' });

      if (search) {
        query.set('q', search);
      }

      const result = await read(path, pageSchema, query);

      items.push(...result.items);

      if (!result.hasNext) {
        return items;
      }
    }
  }

  return { read, write, cursor, pages };
}

export const assignmentPath = outpatient + '/room-encounters/assigned';
export const assignmentPage = <T>(schema: z.ZodType<T>) =>
  z.object({ items: z.array(schema), nextCursor: id.nullish() });
