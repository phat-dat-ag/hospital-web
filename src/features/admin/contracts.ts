import { z } from 'zod';

export const managedRole = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const account = z.object({
  id: z.uuid(),
  username: z.string(),
  email: z.string(),
  isActivated: z.boolean(),
  role: z.union([managedRole, z.literal(5)]),
});

export const accountPage = z.object({
  content: z.array(account),
  page: z.int().nonnegative(),
  totalPages: z.int().nonnegative(),
});

export const search = z.object({
  isActivated: z.boolean(),
  field: z.enum(['usernamePattern', 'emailPattern']),
  text: z.string().trim().max(100),
  page: z.int().nonnegative(),
});

export const assignmentKind = z.enum([
  'ROOM',
  'CASHIER',
  'PHARMACY',
  'ANCILLARY',
]);

export const optionKind = z.enum(['ROOM', 'ANCILLARY', 'DOCTOR']);

export const scope = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  active: z.boolean(),
});

const assignment = z.object({
  id: z.uuid(),
  kind: assignmentKind,
  scope: scope.nullish(),
  canVerify: z.boolean(),
});

export const access = z.object({
  assignments: z.array(assignment),
  doctorProfile: scope.nullish(),
});

const grant = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['CASHIER', 'PHARMACY']) }),
  z.object({ kind: z.literal('ROOM'), scopeId: z.uuid() }),
  z.object({
    kind: z.literal('ANCILLARY'),
    scopeId: z.uuid(),
    canVerify: z.boolean(),
    expectedAssignmentId: z.uuid().optional(),
  }),
]);

export const command = z.discriminatedUnion('type', [
  z.object({ type: z.literal('activation'), isActivated: z.boolean() }),
  z.object({
    type: z.literal('role'),
    role: managedRole,
    expectedRole: managedRole,
  }),
  z.object({ type: z.literal('grant'), grant }),
  z.object({ type: z.literal('revoke'), assignmentId: z.uuid() }),
  z.object({ type: z.literal('link'), doctorId: z.uuid() }),
]);

export type Account = z.infer<typeof account>;

export type AccountPage = z.infer<typeof accountPage>;

export type AccountSearch = z.infer<typeof search>;

export type Access = z.infer<typeof access>;

export type AssignmentKind = z.infer<typeof assignmentKind>;

export type OptionKind = z.infer<typeof optionKind>;

export type Scope = z.infer<typeof scope>;

export type Command = z.infer<typeof command>;

export const roleLabels: Record<Account['role'], string> = {
  1: 'Người dùng',
  2: 'Người bệnh',
  3: 'Nhân viên',
  4: 'Bác sĩ',
  5: 'Quản trị viên',
};

export const assignmentLabels: Record<AssignmentKind, string> = {
  ROOM: 'Điều phối phòng',
  CASHIER: 'Thu ngân',
  PHARMACY: 'Nhà thuốc',
  ANCILLARY: 'Cận lâm sàng',
};
