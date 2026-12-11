import { z } from 'zod';

import {
  id,
  instant,
  progress,
  quoteToken,
  room,
  roomTicket,
} from '@/features/outpatient/contracts';

export const text = (max: number) => z.string().trim().min(1).max(max);
export const revision = z.int().nonnegative();
export const amount = revision;

export const assignment = progress.extend({
  room,
  ticket: roomTicket,
  patientName: z.string().nullish(),
  awaitedResults: z
    .object({
      orderIds: z.array(id),
      pendingOrderIds: z.array(id),
      cancelledOrderIds: z.array(id),
      readyToResume: z.boolean(),
    })
    .nullish(),
});

export const noteSummary = z.object({
  id,
  type: z.enum(['assessment', 'patient_report']),
  status: z.enum(['draft', 'signed']),
  authorDoctorId: id,
});

export const note = noteSummary.extend({
  content: z.string(),
  revision: quoteToken,
});

export const diagnosisCode = z.object({
  id,
  code: z.string(),
  description: z.string(),
});

export const diagnosis = z.object({
  id,
  code: diagnosisCode,
  primary: z.boolean(),
  status: z.string(),
  clinicalDescription: z.string().nullish(),
});

export const conclusion = z.object({
  conclusion: z.string().nullish(),
  templateCode: z.string().nullish(),
});

export const template = z.object({ code: z.string(), text: z.string() });

export const service = z.object({
  id,
  code: z.string(),
  name: z.string(),
  kind: z.string(),
  bhytCoverageBasisPoints: revision.nullish(),
});

export const grant = service
  .pick({ code: true, name: true })
  .extend({ serviceId: id, canVerify: z.boolean() });

export const stages = {
  awaiting_authorization: 'Chờ thu ngân duyệt',
  authorized: 'Đã duyệt, chờ nhận',
  in_progress: 'Đã nhận, chưa thực hiện',
  work_started: 'Đã bắt đầu thực hiện',
  awaiting_result: 'Đã thực hiện, chờ nhập kết quả',
  awaiting_verification: 'Chờ xác minh kết quả',
  verified: 'Đã xác minh',
  correction_pending: 'Chờ xác minh bản hiệu chỉnh',
  cancelled: 'Đã hủy',
} as const;

export const order = z.object({
  id,
  service,
  required: z.boolean(),
  stage: z.enum(
    Object.keys(stages) as [keyof typeof stages, ...(keyof typeof stages)[]],
  ),
  priceVnd: amount,
  estimatedPatientPayVnd: amount.nullish(),
  confirmedPatientPayVnd: amount.nullish(),
  workStartedAt: instant.nullish(),
});

export const workItem = z.object({
  order,
  clinicalRequest: z.string(),
  operator: z
    .object({ assignedPerformer: z.boolean(), roomDeparted: z.boolean() })
    .optional(),
});

export const resultValues = z.object({
  numericValue: z.number().nullish(),
  text: z.string().nullish(),
  unit: z.string().nullish(),
  correctionReason: z.string().nullish(),
});

const verifiedResult = z.object({
  id,
  revision,
  values: resultValues,
  verifiedAt: instant,
});

export const resultDraft = z.object({
  id,
  reportedBy: id,
  expectedRevision: revision,
  values: resultValues,
});

export const verifiedResults = z.object({
  current: verifiedResult.nullish(),
  history: z.array(verifiedResult),
});

export const serviceResults = verifiedResults.extend({
  draft: resultDraft.nullish(),
});

export const finance = z.object({
  visitId: id,
  revision,
  paymentCategory: z.enum(['service', 'bhyt']),
  balance: z.object({
    depositsVnd: amount,
    topUpsVnd: amount,
    committedNotPerformedVnd: amount,
    performedPatientPayVnd: amount,
    availableVnd: z.int(),
    knownProposedPatientPayVnd: amount,
    unknownProposedOrderCount: revision,
  }),
  orders: z.array(order),
});

export const medication = z.object({
  id,
  code: z.string(),
  genericName: z.string(),
  brandName: z.string().nullish(),
  dosageForm: z.string().nullish(),
  strength: z.string().nullish(),
});

export const itemInput = z.object({
  medicationId: id,
  dosage: text(500),
  administrationRoute: text(80),
  frequency: text(500),
  quantity: z.number().positive().max(999999999.999),
  quantityUnit: text(40),
  durationDays: z.int().positive().nullish(),
  startsOn: z.iso.date().nullish(),
  endsOn: z.iso.date().nullish(),
  instructions: z.string().max(2000).nullish(),
  asNeeded: z.boolean().optional(),
});

const item = itemInput.omit({ medicationId: true }).extend({ id, medication });
const prescriptionEvidence = z.object({
  id,
  number: z.string(),
  items: z.array(item),
});

export const prescription = prescriptionEvidence.extend({
  prescriberId: id,
  revision,
  status: z.enum(['draft', 'signed', 'cancelled', 'superseded']),
  signedAt: instant.nullish(),
});

const roomOutcome = progress.pick({ encounterId: true, status: true }).extend({
  roomName: z.string(),
  doctorId: id.nullish(),
  skipReason: z.string().nullish(),
  departureReason: z.string().nullish(),
  departureNote: z.string().nullish(),
});

const evidence = z.object({
  rooms: z.array(roomOutcome),
  clinical: z
    .array(
      z.object({
        encounterId: id,
        conclusion: z.string().nullish(),
        signedNoteIds: z.array(id),
        activeDiagnosisIds: z.array(id),
        prescriptions: z.array(prescriptionEvidence),
        verifiedResults: z.array(
          resultValues.extend({ id, orderId: id, revision }),
        ),
      }),
    )
    .nullish(),
});

const clinicalOutcome = z.enum(['completed_care', 'incomplete_care']);

export const review = z.object({
  responsibleEncounterId: id.nullish(),
  responsibleDoctorId: id.nullish(),
  canFinalize: z.boolean(),
  finalized: z.boolean(),
  reviewToken: quoteToken.nullish(),
  clinicalOutcome: clinicalOutcome.nullish(),
  blockers: z.array(
    z.object({
      code: z.string(),
      resourceId: id.nullish(),
      action: z.string().nullish(),
    }),
  ),
  evidence,
});

export const finalized = z.object({
  signedAt: instant,
  conclusion: z.string(),
  clinicalOutcome,
  evidence,
});

export type Assignment = z.infer<typeof assignment>;
export type Order = z.infer<typeof order>;
export type WorkItem = z.infer<typeof workItem>;
export type ResultValues = z.infer<typeof resultValues>;
export type Prescription = z.infer<typeof prescription>;
export type Medication = z.infer<typeof medication>;
export type PrescriptionItemInput = z.infer<typeof itemInput>;
