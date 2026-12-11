'use server';

import { z } from 'zod';

import {
  authorized,
  authorizedRead,
  collectPages,
  pageQuery,
} from '@/features/outpatient/access';
import { id } from '@/features/outpatient/contracts';

import { hospitalApi, outpatient, servicePath, visitPath } from './api';
import {
  amount,
  finance,
  grant,
  resultDraft,
  revision,
  serviceResults,
  text,
  verifiedResults,
  workItem,
} from './contracts';

function serviceGrants(bearer: string) {
  return hospitalApi(bearer).cursor(
    outpatient + '/ancillary/service-grants',
    grant,
    ({ serviceId }) => serviceId,
  );
}

export async function initialServiceGrants() {
  return authorizedRead('services', serviceGrants);
}

export async function readServiceWork(input: unknown) {
  return authorized('services', async (bearer, actor) => {
    const serviceId = id.parse(input);
    const grants = await serviceGrants(bearer);
    const selected = grants.find((entry) => entry.serviceId === serviceId);

    if (!selected) {
      return null;
    }

    const items = await hospitalApi(bearer).cursor(
      servicePath(serviceId) + '/worklist',
      workItem,
      ({ order }) => order.id,
    );

    return { items, canVerify: selected.canVerify, actor };
  });
}

const target = z.object({ serviceId: id, orderId: id });

function orderPath({ serviceId, orderId }: z.infer<typeof target>) {
  return servicePath(serviceId) + '/orders/' + orderId;
}

export async function readServiceResult(input: unknown) {
  return authorized('services', (bearer) =>
    hospitalApi(bearer).read(
      orderPath(target.parse(input)) + '/results',
      serviceResults,
    ),
  );
}

export async function performService(input: unknown) {
  return authorized('services', (bearer) => {
    const { action, ...order } = target
      .extend({ action: z.enum(['start', 'work-start', 'performance']) })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      orderPath(order) + '/' + action,
      workItem,
    );
  });
}

export async function saveServiceResult(input: unknown) {
  return authorized('services', (bearer) => {
    const { serviceId, orderId, ...body } = target
      .extend({
        expectedRevision: revision,
        expectedDraftId: id.optional(),
        numericValue: z.number().optional(),
        text: text(4000).optional(),
        unit: text(40).optional(),
        correctionReason: text(500).optional(),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'PUT',
      orderPath({ serviceId, orderId }) + '/result-draft',
      resultDraft,
      body,
    );
  });
}

export async function verifyServiceResult(input: unknown) {
  return authorized('services', (bearer) => {
    const { serviceId, orderId, draftId } = target
      .extend({ draftId: id })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      orderPath({ serviceId, orderId }) + '/result-verification',
      verifiedResults.shape.history.element,
      { draftId },
    );
  });
}

export async function readAncillaryFinance(input: unknown) {
  return authorized('payments', async (bearer) => {
    const path = visitPath(id.parse(input)) + '/ancillary-finance';
    const api = hospitalApi(bearer);
    const first = await api.read(path, finance, pageQuery(100));
    const last = first.orders.at(-1);

    if (first.orders.length < 100 || !last) {
      return first;
    }

    const remaining = await collectPages(async (after?: string) => {
      const page = await api.read(
        path,
        finance,
        pageQuery(100, after ?? last.id),
      );

      if (page.revision !== first.revision) {
        return { items: [], nextCursor: undefined };
      }

      return {
        items: page.orders,
        nextCursor:
          page.orders.length === 100 ? page.orders.at(-1)?.id : undefined,
      };
    });

    const current = await api.read(path, finance, pageQuery(1));

    return current.revision === first.revision
      ? { ...first, orders: [...first.orders, ...remaining] }
      : null;
  });
}

const receipt = z.object({ id, receivedVnd: amount.nullish() });

export async function approveAncillary(input: unknown) {
  return authorized('payments', (bearer) => {
    const { visitId, requestId, ...body } = z
      .object({
        visitId: id,
        requestId: id,
        expectedRevision: revision,
        orderIds: z.array(id).min(1).max(50),
        receivedVnd: amount,
        cashierExplanation: text(500).optional(),
        deferToSettlement: z.boolean(),
        coverage: z
          .record(id, z.object({ patientPayVnd: amount, reference: text(128) }))
          .optional(),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      visitPath(visitId) + '/ancillary-authorizations',
      receipt,
      body,
      requestId,
    );
  });
}

export async function recordAncillaryDeposit(input: unknown) {
  return authorized('payments', (bearer) => {
    const { visitId, ...body } = z
      .object({
        visitId: id,
        requestId: id,
        expectedRevision: revision,
        receivedVnd: amount.positive(),
        reason: text(500),
      })
      .parse(input);

    return hospitalApi(bearer).write(
      'POST',
      visitPath(visitId) + '/ancillary-deposits',
      receipt,
      body,
    );
  });
}
