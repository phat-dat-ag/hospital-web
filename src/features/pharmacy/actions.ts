'use server';

import { z } from 'zod';

import {
  authorized,
  collectPages,
  pageQuery,
} from '@/features/outpatient/access';
import { id, mrn } from '@/features/outpatient/contracts';
import { gateway, pharmacyRoutes as routes } from '@/server/gateway';

import {
  prescription,
  purchaseCommand,
  purchaseReview,
  purchaseTarget,
  saleReceipt,
  settledVisit,
} from './contracts';

const visitPage = z.object({
  items: z.array(settledVisit),
  nextCursor: id.nullish(),
});
const prescriptionPage = z.object({
  items: z.array(prescription),
  nextCursor: id.nullish(),
});

export async function findPharmacyVisits(input: unknown) {
  return authorized('prescriptions', (bearer) => {
    const medicalRecordNumber = mrn.parse(input);

    return collectPages((after?: string) =>
      gateway(routes.lookup, visitPage, {
        bearer,
        body: { medicalRecordNumber, after },
      }),
    );
  });
}

export async function listPrescriptions(input: unknown) {
  return authorized('prescriptions', (bearer) => {
    const visitId = id.parse(input);

    return collectPages((after?: string) =>
      gateway(routes.prescriptions(visitId), prescriptionPage, {
        bearer,
        query: pageQuery(20, after),
      }),
    );
  });
}

export async function reviewPurchase(input: unknown) {
  return authorized('prescriptions', (bearer) => {
    const { visitId, prescriptionId } = purchaseTarget.parse(input);

    return gateway(routes.review(visitId, prescriptionId), purchaseReview, {
      bearer,
    });
  });
}

export async function confirmPurchase(input: unknown) {
  return authorized('prescriptions', (bearer) => {
    const { visitId, prescriptionId, ...body } = purchaseCommand.parse(input);

    return gateway(routes.sale(visitId, prescriptionId, 'POST'), saleReceipt, {
      bearer,
      body,
    });
  });
}

export async function readReceipt(input: unknown) {
  return authorized('prescriptions', (bearer) => {
    const { visitId, prescriptionId } = purchaseTarget.parse(input);

    return gateway(routes.sale(visitId, prescriptionId, 'GET'), saleReceipt, {
      bearer,
    });
  });
}
