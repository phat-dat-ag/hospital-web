import { z } from 'zod';

export const id = z.uuid();

export const instant = z.iso.datetime();

export const lane = z.enum(['BHYT', 'PRIORITY', 'NON_BHYT']);

export const category = z.enum(['BHYT', 'SERVICE']);

export const method = z.enum(['CASH', 'NO_AMOUNT_DUE']);

export const identifier = z.enum(['CCCD', 'BHYT', 'MRN']);

export const quoteToken = z.string().regex(/^[0-9a-f]{64}$/);

export const mrn = z.string().trim().min(1).max(40);

export const ticketStatus = z.enum([
  'waiting',
  'serving',
  'missed',
  'paused',
  'served',
  'cancelled',
]);

const ticket = z.object({
  id,
  number: z.int().positive(),
  clinicDate: z.iso.date(),
  status: ticketStatus,
  changedAt: instant,
});

export const receptionTicket = ticket.extend({ queue: lane });

export const roomTicket = ticket.extend({
  roomId: id,
  visitId: id,
  encounterId: id,
});

export const room = z.object({ id, code: z.string(), name: z.string() });

export const patient = z.object({
  id,
  medicalRecordNumber: z.string(),
  givenName: z.string().nullish(),
  familyName: z.string().nullish(),
  dateOfBirth: z.iso.date().nullish(),
});

const price = z.int().nonnegative();
const visitRoom = z.object({ room, examinationPriceVnd: price });
const visitBase = z.object({
  id,
  paymentCategory: category,
  registrationDate: z.iso.date(),
});

export const pendingVisit = visitBase.extend({
  intakeStatus: z.literal('awaiting_payment'),
  quote: z.object({
    rateId: id,
    unitPriceVnd: price,
    amountVnd: price,
    token: quoteToken,
  }),
  rooms: z.array(visitRoom),
});

export const paidVisit = visitBase.extend({
  intakeStatus: z.literal('paid'),
  payment: z.object({ id, amountVnd: price, method, postedAt: instant }),
  rooms: z.array(
    visitRoom.extend({
      ticketId: id,
      ticketNumber: z.int().positive(),
      ticketStatus,
      ticketDate: z.iso.date(),
    }),
  ),
});

export const visit = z.discriminatedUnion('intakeStatus', [
  pendingVisit,
  paidVisit,
]);

export const cashierVisit = z.object({
  visitId: id,
  registrationDate: z.iso.date(),
  receptionNumber: z.int().positive(),
  settledAt: instant.nullish(),
  actions: z.array(
    z.enum([
      'REVIEW_EXAMINATION_PAYMENT',
      'REVIEW_ANCILLARY_FINANCE',
      'REVIEW_SETTLEMENT',
      'READ_RECORDED_SETTLEMENT',
    ]),
  ),
});

export const progress = z.object({
  encounterId: id,
  doctorId: id.nullish(),
  status: z.enum([
    'scheduled',
    'arrived',
    'in_progress',
    'paused',
    'completed',
    'skipped',
    'left_during_care',
  ]),
  updatedAt: instant,
  startedAt: instant.nullish(),
  resolvedAt: instant.nullish(),
});

export const doctor = z.object({ id, displayName: z.string() });

export type Lane = z.infer<typeof lane>;

export type Category = z.infer<typeof category>;

export type PaymentMethod = z.infer<typeof method>;

export type ReceptionTicket = z.infer<typeof receptionTicket>;

export type RoomTicket = z.infer<typeof roomTicket>;

export type Room = z.infer<typeof room>;

export type Patient = z.infer<typeof patient>;

export type Visit = z.infer<typeof visit>;

export type CashierVisit = z.infer<typeof cashierVisit>;

export type Progress = z.infer<typeof progress>;

export type Doctor = z.infer<typeof doctor>;

export type WorkError = {
  message: string;
  code?: string;
  reference?: string;
  uncertain?: boolean;
  details?: { code: string; resourceId?: string }[];
};

export type Result<T> =
  { data: T; error?: never } | { data?: never; error: WorkError };

export const lanes: Record<Lane, string> = {
  BHYT: 'BHYT',
  PRIORITY: 'Ưu tiên',
  NON_BHYT: 'Không BHYT',
};

export const categories: Record<Category, string> = {
  BHYT: 'BHYT',
  SERVICE: 'Dịch vụ',
};

export const methods: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  NO_AMOUNT_DUE: 'Không phải thu tiền',
};

export const ticketLabels: Record<RoomTicket['status'], string> = {
  waiting: 'Đang chờ',
  serving: 'Đang phục vụ',
  missed: 'Đã qua lượt',
  paused: 'Tạm dừng',
  served: 'Đã phục vụ',
  cancelled: 'Đã hủy',
};

export const encounterLabels: Record<Progress['status'], string> = {
  scheduled: 'Chờ ghi nhận có mặt',
  arrived: 'Đã có mặt',
  in_progress: 'Đang khám',
  paused: 'Tạm dừng',
  completed: 'Đã khám',
  skipped: 'Đã bỏ qua',
  left_during_care: 'Đã rời phòng',
};

export function money(amount: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
}

export function paymentMethod(amount: number): PaymentMethod {
  return amount === 0 ? 'NO_AMOUNT_DUE' : 'CASH';
}
