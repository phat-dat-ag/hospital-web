'use server';

import { z } from 'zod';

import { gateway, outpatientRoutes as routes } from '@/server/gateway';

import { authorized, roomCatalog } from './access';
import {
  category,
  id,
  identifier,
  lane,
  patient,
  receptionTicket,
  visit,
} from './contracts';

export async function receptionCommand(input: unknown) {
  return authorized('intake', (bearer) => {
    const { action, ...body } = z
      .object({
        action: z.enum(['issue', 'call']),
        queue: lane,
        requestId: id,
      })
      .parse(input);

    return gateway(
      action === 'issue' ? routes.issue : routes.callReception,
      receptionTicket.nullable(),
      { bearer, body },
    );
  });
}

export async function receptionReadback(input: unknown) {
  return authorized('intake', async (bearer) => {
    const { ticketId, visitId } = z
      .object({ ticketId: id, visitId: id })
      .parse(input);

    const [ticket, currentVisit] = await Promise.all([
      gateway(routes.receptionTicket(ticketId), receptionTicket, { bearer }),
      gateway(routes.visit(visitId), visit, { bearer }),
    ]);

    return { ticket, visit: currentVisit };
  });
}

export async function registrationRooms() {
  return authorized('intake', roomCatalog);
}

export async function identifyPatient(input: unknown) {
  return authorized('intake', (bearer) => {
    const { ticketId, ...body } = z
      .object({
        ticketId: id,
        type: identifier,
        value: z.string().trim().min(1).max(256),
      })
      .parse(input);

    return gateway(routes.findPatient(ticketId), patient, { bearer, body });
  });
}

export async function createReceptionPatient(input: unknown) {
  return authorized('intake', (bearer) => {
    const { ticketId, ...body } = z
      .object({
        ticketId: id,
        givenName: z.string().trim().min(1).max(100),
        familyName: z.string().trim().min(1).max(100).optional(),
        dateOfBirth: z.iso.date().optional(),
      })
      .parse(input);

    return gateway(routes.createPatient(ticketId), patient, { bearer, body });
  });
}

export async function registerReceptionVisit(input: unknown) {
  return authorized('intake', (bearer) => {
    const { ticketId, ...body } = z
      .object({
        ticketId: id,
        patientId: id,
        paymentCategory: category,
        roomIds: z.array(id).min(1).max(50),
      })
      .parse(input);

    return gateway(routes.registerVisit(ticketId), visit, { bearer, body });
  });
}
