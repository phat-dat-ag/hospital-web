import 'server-only';

import { headers } from 'next/headers';
import { z } from 'zod';

import { getConfig } from '@/server/config';
import { gateway, GatewayError, outpatientRoutes } from '@/server/gateway';
import { getSession } from '@/server/session';
import { getWorkspaceAccess } from '@/server/workspace-access';

import { room, type Result, type WorkError } from './contracts';

type Area =
  | 'intake'
  | 'rooms'
  | 'payments'
  | 'assignments'
  | 'services'
  | 'prescriptions'
  | 'accounts';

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
  ENCOUNTER_SIGNED_ASSESSMENT_REQUIRED:
    'Cần ký đánh giá lâm sàng trước khi hoàn tất phòng.',
  ENCOUNTER_PRIMARY_DIAGNOSIS_REQUIRED:
    'Cần đúng một chẩn đoán chính đang hiệu lực.',
  ENCOUNTER_CONCLUSION_REQUIRED: 'Cần lưu kết luận riêng của phòng khám.',
  ANCILLARY_RESULTS_PENDING: 'Còn chỉ định cần xử lý hoặc xác minh kết quả.',
  ANCILLARY_DEPOSIT_REQUIRED: 'Chỉ định đang chờ thu ngân duyệt.',
  ANCILLARY_DEPOSIT_AMOUNT:
    'Số tiền thực thu không phù hợp với số dư và phần người bệnh trả.',
  ANCILLARY_PATIENT_PAY_UNKNOWN:
    'Cần xác nhận căn cứ và phần người bệnh trả theo BHYT.',
  ANCILLARY_STALE_DECISION:
    'Thông tin tài chính đã thay đổi. Hãy tải lại và đối chiếu trước khi ghi nhận tiền.',
  PRESCRIPTION_DRAFT_PENDING: 'Cần ký hoặc hủy bản nháp đơn thuốc.',
  PRESCRIPTION_EMPTY: 'Cần ít nhất một thuốc để ký đơn.',
  PRESCRIPTION_CONFLICT:
    'Đơn thuốc đã thay đổi. Hãy tải lại và kiểm tra phiên bản.',
  OUTPATIENT_REVIEW_STALE:
    'Dữ liệu đã thay đổi sau khi rà soát. Hãy tải lại bản rà soát trước khi ký.',
  OUTPATIENT_FINALIZATION_BLOCKED:
    'Lượt khám còn điều kiện cần xử lý trước khi ký.',
  OUTPATIENT_SETTLEMENT_STALE:
    'Số liệu quyết toán đã thay đổi. Hãy đối chiếu số tiền đã giao nhận và xác nhận lại theo số liệu mới.',
  OUTPATIENT_SETTLEMENT_BLOCKED:
    'Lượt khám chưa đủ điều kiện quyết toán. Hãy xem các mục cần xử lý.',
  OUTPATIENT_SETTLEMENT_CONFLICT:
    'Lượt khám đã được quyết toán theo yêu cầu khác. Hãy kiểm tra kết quả đã ghi nhận.',
  OUTPATIENT_SETTLEMENT_MOVEMENT_REQUIRED:
    'Hãy xác nhận sau khi đã thực thu hoặc hoàn tiền.',
  PHARMACY_REVIEW_STALE:
    'Báo giá đã thay đổi. Hãy đối chiếu khoản đã nhận và xác nhận lại theo giá mới.',
  PHARMACY_ITEMS_UNAVAILABLE:
    'Chưa thể cấp đủ đơn. Hãy xem các thuốc cần xử lý và tải lại báo giá sau khi xử lý.',
  PHARMACY_ALREADY_DISPENSED: 'Đơn đã được cấp. Hãy kiểm tra biên nhận.',
  PHARMACY_SALE_PENDING:
    'Đơn có giao dịch đang chờ xử lý. Hãy liên hệ bộ phận phụ trách nhà thuốc.',
  PHARMACY_PRESCRIPTION_INELIGIBLE:
    'Đơn đã thay đổi. Hãy tải lại danh sách và chọn phiên bản đang hiệu lực.',
  PHARMACY_SETTLEMENT_REQUIRED: 'Lượt khám cần được thu ngân quyết toán trước.',
  ADMIN_ACCESS_CONFLICT:
    'Quyền hoặc hồ sơ đã thay đổi. Hãy xem lại trạng thái mới.',
  ADMIN_ACCOUNT_INELIGIBLE:
    'Cần tài khoản nhân viên đã kích hoạt để cấp quyền nghiệp vụ.',
  USER_ROLE_CONFLICT: 'Vai trò đã thay đổi. Hãy đối chiếu trạng thái mới.',
  USER_ROLE_PROTECTED: 'Vai trò quản trị viên được quản lý riêng.',
  DOCTOR_ACCOUNT_INACTIVE: 'Cần kích hoạt tài khoản bác sĩ trước khi liên kết.',
  DOCTOR_ACCOUNT_ROLE_INVALID:
    'Cần gán vai trò bác sĩ cho tài khoản trước khi liên kết.',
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
    code,
    reference: requestId,
    uncertain: status >= 500,
    details: error.details,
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

  return authorizedRead(area, operation);
}

export async function authorizedRead<T>(
  area: Area,
  operation: (bearer: string, actor: string) => Promise<T>,
): Promise<Result<T>> {
  const session = await getSession();

  if (!session) {
    return {
      error: { message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' },
    };
  }

  const workspace = {
    payments: 'cashier',
    intake: 'reception',
    rooms: 'reception',
    assignments: 'doctor',
    services: 'ancillary',
    prescriptions: 'pharmacy',
    accounts: 'admin',
  } as const;
  const workspaceId = workspace[area];
  const { access, issues } = await getWorkspaceAccess();
  const sections: readonly string[] =
    access.find(({ id }) => id === workspaceId)?.sections ?? [];

  if (!sections.includes(area)) {
    const reference = issues[workspaceId];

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
