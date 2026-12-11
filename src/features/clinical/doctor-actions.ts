'use server';

import { z } from 'zod';

import {
  authorized,
  authorizedRead,
  collectPages,
  pageQuery,
} from '@/features/outpatient/access';
import { id, quoteToken } from '@/features/outpatient/contracts';

import {
  assignmentPage,
  assignmentPath,
  chartPath,
  hospitalApi,
  outpatient,
  roomPath,
  visitPath,
} from './api';
import {
  assignment,
  conclusion,
  diagnosis,
  diagnosisCode,
  finalized,
  itemInput,
  medication,
  note,
  noteSummary,
  prescription,
  review,
  revision,
  service,
  template,
  text,
  verifiedResults,
  workItem,
} from './contracts';

async function doctorWorklist(bearer: string) {
  const api = hospitalApi(bearer);

  return collectPages((after?: string) =>
    api.read(assignmentPath, assignmentPage(assignment), pageQuery(100, after)),
  );
}

export async function initialDoctorWorklist() {
  return authorizedRead('assignments', doctorWorklist);
}

export async function refreshDoctorWorklist() {
  return authorized('assignments', doctorWorklist);
}

export async function openAssignment(input: unknown) {
  return authorized('assignments', async (bearer) => {
    const encounterId = id.parse(input);
    const room = (await doctorWorklist(bearer)).find(
      (item) => item.encounterId === encounterId,
    );

    return room ?? null;
  });
}

export async function readChart(input: unknown) {
  return authorized('assignments', async (bearer) => {
    const encounterId = id.parse(input);
    const path = chartPath(encounterId);
    const api = hospitalApi(bearer);
    const [notes, diagnoses, roomConclusion] = await Promise.all([
      api
        .pages(path + '/notes', noteSummary)
        .then((items) =>
          Promise.all(
            items.map(({ id }) => api.read(path + '/notes/' + id, note)),
          ),
        ),
      api.pages(path + '/diagnoses', diagnosis),
      api.read(path + '/conclusion', conclusion),
    ]);

    return { notes, diagnoses, roomConclusion };
  });
}

export async function readChartCatalogs() {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).pages(
      '/api/v1/hospital/conclusion-templates',
      template,
    ),
  );
}

export async function searchDiagnoses(input: unknown) {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).pages(
      '/api/v1/hospital/diagnosis-codes',
      diagnosisCode,
      z.string().trim().max(100).parse(input),
    ),
  );
}

export async function readDoctorOrders(input: unknown) {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).cursor(
      roomPath(id.parse(input)) + '/ancillary-orders',
      workItem,
      ({ order }) => order.id,
    ),
  );
}

export async function readServiceCatalog() {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).cursor(
      outpatient + '/ancillary/catalog',
      service,
      ({ id }) => id,
    ),
  );
}

export async function readDoctorResult(input: unknown) {
  return authorized('assignments', (bearer) => {
    const { visitId, encounterId, orderId } = z
      .object({ visitId: id, encounterId: id, orderId: id })
      .parse(input);
    const path =
      visitPath(visitId) +
      '/room-encounters/' +
      encounterId +
      '/ancillary-orders/' +
      orderId +
      '/results';

    return hospitalApi(bearer).read(path, verifiedResults);
  });
}

export async function readPrescriptions(input: unknown) {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).cursor(
      roomPath(id.parse(input)) + '/prescriptions',
      prescription,
      ({ id }) => id,
    ),
  );
}

export async function searchMedications(input: unknown) {
  return authorized('assignments', (bearer) => {
    const q = z.string().trim().max(100).parse(input);

    return hospitalApi(bearer).read(
      outpatient + '/medications',
      z.array(medication),
      new URLSearchParams({ size: '100', q }),
    );
  });
}

export async function readFinalization(input: unknown) {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).read(
      visitPath(id.parse(input)) + '/finalization-review',
      review,
    ),
  );
}

export async function readSignedConclusion(input: unknown) {
  return authorized('assignments', (bearer) =>
    hospitalApi(bearer).read(
      visitPath(id.parse(input)) + '/finalization',
      finalized,
    ),
  );
}

export async function changeRoom(
  encounter: unknown,
  action: unknown,
  input?: unknown,
) {
  return authorized('assignments', (bearer) => {
    const encounterId = id.parse(encounter);
    const transition = z
      .enum(['start', 'completion', 'pause', 'resume', 'departure'])
      .parse(action);
    const path = roomPath(encounterId) + '/' + transition;
    const api = hospitalApi(bearer);

    switch (transition) {
      case 'pause':
        return api.write(
          'POST',
          path,
          assignment,
          z.object({ orderIds: z.array(id).min(1).max(50) }).parse(input),
        );
      case 'resume':
        return api.write(
          'POST',
          path,
          assignment,
          z
            .object({ acknowledgedCancelledOrderIds: z.array(id).max(50) })
            .optional()
            .parse(input),
        );
      case 'departure':
        return api.write(
          'POST',
          path,
          assignment,
          z
            .object({ reason: text(500), clinicalNote: text(4000) })
            .parse(input),
        );
      default:
        return api.write('POST', path, assignment);
    }
  });
}

export async function saveNote(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const path = chartPath(id.parse(encounter)) + '/notes';
    const api = hospitalApi(bearer);
    const edit = z.object({
      noteId: id,
      expectedRevision: quoteToken,
      content: text(10000),
    });
    const create = z.object({ type: note.shape.type, content: text(10000) });
    const parsed = edit.safeParse(input);

    if (parsed.success) {
      const { noteId, ...body } = parsed.data;

      return api.write('PATCH', path + '/' + noteId, note, body);
    }

    return api.write('POST', path, note, create.parse(input));
  });
}

export async function signNote(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const { noteId, ...body } = z
      .object({ noteId: id, expectedRevision: quoteToken })
      .parse(input);
    const path =
      chartPath(id.parse(encounter)) + '/notes/' + noteId + '/signature';

    return hospitalApi(bearer).write('POST', path, note, body);
  });
}

export async function saveDiagnosis(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const body = z
      .object({
        diagnosisCodeId: id,
        primary: z.boolean(),
        clinicalDescription: z.string().trim().max(2000).optional(),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      chartPath(id.parse(encounter)) + '/diagnoses',
      diagnosis,
      body,
    );
  });
}

export async function saveConclusion(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const body = z
      .object({ conclusion: text(4000), templateCode: text(40).optional() })
      .parse(input);

    return hospitalApi(bearer).write(
      'PUT',
      chartPath(id.parse(encounter)) + '/conclusion',
      conclusion,
      body,
    );
  });
}

export async function createOrder(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const { requestId, ...body } = z
      .object({
        requestId: id,
        serviceId: id,
        required: z.boolean(),
        clinicalRequest: text(2000),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      roomPath(id.parse(encounter)) + '/ancillary-orders',
      workItem,
      body,
      requestId,
    );
  });
}

export async function cancelOrder(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const { orderId, ...body } = z
      .object({ orderId: id, reason: text(500) })
      .parse(input);
    const path =
      roomPath(id.parse(encounter)) +
      '/ancillary-orders/' +
      orderId +
      '/cancel';

    return hospitalApi(bearer).write('POST', path, workItem, body);
  });
}

export async function savePrescription(encounter: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const path = roomPath(id.parse(encounter)) + '/prescriptions';
    const api = hospitalApi(bearer);
    const items = z.array(itemInput).max(30);
    const edit = z
      .object({ prescriptionId: id, expectedRevision: revision, items })
      .safeParse(input);

    if (edit.success) {
      const { prescriptionId, ...body } = edit.data;

      return api.write('PUT', path + '/' + prescriptionId, prescription, body);
    }

    const body = z.object({ requestId: id, items }).parse(input);

    return api.write('POST', path, prescription, body);
  });
}

export async function resolvePrescription(
  encounter: unknown,
  action: unknown,
  input: unknown,
) {
  return authorized('assignments', (bearer) => {
    const command = z.enum(['signature', 'discard']).parse(action);
    const base = z.object({ prescriptionId: id, expectedRevision: revision });
    const { prescriptionId, ...body } = (
      command === 'discard' ? base.extend({ reason: text(500) }) : base
    ).parse(input);
    const path =
      roomPath(id.parse(encounter)) +
      '/prescriptions/' +
      prescriptionId +
      '/' +
      command;

    return hospitalApi(bearer).write('POST', path, prescription, body);
  });
}

export async function signFinalization(visit: unknown, input: unknown) {
  return authorized('assignments', (bearer) => {
    const body = z
      .object({
        requestId: id,
        reviewToken: quoteToken,
        conclusion: text(8000),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      visitPath(id.parse(visit)) + '/finalization',
      finalized,
      body,
    );
  });
}
