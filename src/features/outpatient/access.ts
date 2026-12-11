import 'server-only';

import { headers } from 'next/headers';
import { z } from 'zod';

import { getConfig } from '@/server/config';
import { gateway, GatewayError, outpatientRoutes } from '@/server/gateway';
import { getSession } from '@/server/session';
import { getWorkspaceAccess } from '@/server/workspace-access';

import { room, type Result, type WorkError } from './contracts';

type Area = 'intake' | 'rooms' | 'payments';

type Page<T, Cursor> = { items: T[]; nextCursor?: Cursor | null };

const messages: Record<string, string> = {
  OUTPATIENT_ALREADY_PAID:
    'Lượt khám đã được thanh toán. Hãy tải lại để xem giao dịch.',
  OUTPATIENT_QUOTE_STALE:
    'Báo giá đã thay đổi. Hãy tải lại, đối chiếu số tiền đã nhận và kiểm tra báo giá mới.',
  OUTPATIENT_PAYMENT_METHOD:
    'Phương thức thanh toán không phù hợp. Hãy tải lại báo giá.',
  OUTPATIENT_ROOM_BUSY: 'Phòng đang phục vụ một số khác. Hãy tải lại hàng đợi.',
  OUTPATIENT_RECEPTION_BUSY:
    'Bạn đang phục vụ một số tiếp đón. Hãy xử lý số hiện tại trước.',
  OUTPATIENT_ROOM_STATE:
    'Trạng thái phòng đã thay đổi hoặc người bệnh đang hoạt động ở phòng khác. Hãy tải lại.',
  OUTPATIENT_TICKET_STATE:
    'Trạng thái số đã thay đổi. Hãy tải lại trước khi tiếp tục.',
  OUTPATIENT_ROOM_UNAVAILABLE:
    'Phòng đã chọn không còn khả dụng. Hãy tải lại danh sách phòng.',
  OUTPATIENT_RATE_MISSING:
    'Chưa có biểu giá hiệu lực. Hãy liên hệ quản trị viên.',
  OUTPATIENT_QUEUE_CATEGORY:
    'Diện thanh toán không phù hợp với luồng tiếp đón.',
  ENCOUNTER_OPEN_VISIT: 'Người bệnh đã có lượt khám đang mở trong ngày.',
};

function gatewayError(error: GatewayError): WorkError {
  const { code, status, requestId } = error;
  const fallback =
    status >= 500
      ? 'Chưa nhận được kết quả từ bệnh viện. Hãy kiểm tra lại trạng thái.'
      : status === 401
        ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
        : status === 403
          ? 'Bạn không có quyền thực hiện thao tác này.'
          : status === 404
            ? 'Không tìm thấy hồ sơ hoặc lượt phù hợp.'
            : status === 409
              ? 'Dữ liệu đã thay đổi hoặc thao tác bị xung đột. Hãy tải lại để kiểm tra.'
              : 'Dữ liệu không hợp lệ. Hãy kiểm tra thông tin và thử lại.';

  return {
    message: Object.hasOwn(messages, code) ? messages[code] : fallback,
    reference: requestId,
    uncertain: status >= 500,
  };
}

export async function authorized<T>(
  area: Area,
  operation: (bearer: string, actor: string) => Promise<T>,
): Promise<Result<T>> {
  if (
    (await headers()).get('origin') !== new URL(getConfig().WEB_ORIGIN).origin
  ) {
    return { error: { message: 'Yêu cầu không hợp lệ.' } };
  }

  const session = await getSession();

  if (!session) {
    return {
      error: { message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' },
    };
  }

  const workspace = area === 'payments' ? 'cashier' : 'reception';
  const { access, issues } = await getWorkspaceAccess();
  const sections: readonly string[] =
    access.find(({ id }) => id === workspace)?.sections ?? [];

  if (!sections.includes(area)) {
    const reference = issues[workspace];

    return {
      error: reference
        ? { message: 'Chưa thể kiểm tra quyền. Hãy thử lại.', reference }
        : { message: 'Bạn không có quyền thực hiện thao tác này.' },
    };
  }

  try {
    return {
      data: await operation(session.tokens.accessToken, session.identity.sub),
    };
  } catch (error) {
    if (error instanceof GatewayError) {
      return { error: gatewayError(error) };
    }

    if (error instanceof z.ZodError) {
      return {
        error: {
          message: 'Dữ liệu không hợp lệ. Hãy kiểm tra thông tin và thử lại.',
        },
      };
    }

    throw error;
  }
}

export async function collectPages<T, Cursor extends number | string>(
  read: (after?: Cursor) => Promise<Page<T, Cursor>>,
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<Cursor>();
  let after: Cursor | undefined;

  do {
    const page = await read(after);

    items.push(...page.items);
    after = page.nextCursor ?? undefined;

    if (after !== undefined) {
      if (seen.has(after)) {
        throw new Error('Hospital returned a repeated cursor');
      }

      seen.add(after);
    }
  } while (after !== undefined);

  return items;
}

export function pageQuery(size: number, after?: string | number) {
  const query = new URLSearchParams({ size: String(size) });

  if (after !== undefined) {
    query.set('after', String(after));
  }

  return query;
}

export function roomCatalog(bearer: string) {
  const page = z.object({
    items: z.array(room),
    nextCursor: z.uuid().nullish(),
  });

  return collectPages((after?: string) =>
    gateway(outpatientRoutes.rooms, page, {
      bearer,
      query: pageQuery(20, after),
    }),
  );
}
