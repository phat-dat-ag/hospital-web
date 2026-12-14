'use server';

import { z } from 'zod';

import {
  gateway,
  GatewayError,
  outpatientRoutes as routes,
} from '@/server/gateway';

import { authorized, collectPages, pageQuery, roomCatalog } from './access';
import {
  doctor,
  id,
  instant,
  progress,
  roomTicket,
  type Room,
} from './contracts';

const ticketPage = z.object({
  items: z.array(roomTicket),
  nextCursor: z.int().positive().nullish(),
});

const doctorPage = z.object({
  items: z.array(doctor),
  nextCursor: id.nullish(),
});

const visitProgress = z.object({ rooms: z.array(progress) });

function currentTicket(roomId: string, bearer: string) {
  return gateway(routes.current(roomId), roomTicket.nullable(), { bearer });
}

export async function assignedRooms() {
  return authorized('rooms', async (bearer) => {
    const catalog = await roomCatalog(bearer);
    const assigned: Room[] = [];

    // The catalog is shared with reception. The scoped current-ticket read
    // verifies the room grant even when there is no ticket in service.
    for (let offset = 0; offset < catalog.length; offset += 8) {
      const candidates = await Promise.all(
        catalog.slice(offset, offset + 8).map(async (room) => {
          try {
            await currentTicket(room.id, bearer);

            return room;
          } catch (error) {
            if (error instanceof GatewayError && error.status === 403) {
              return null;
            }

            throw error;
          }
        }),
      );

      assigned.push(...candidates.filter((room) => room !== null));
    }

    return assigned;
  });
}

export async function readRoomQueue(input: unknown) {
  return authorized('rooms', async (bearer) => {
    const roomId = id.parse(input);

    const [tickets, current] = await Promise.all([
      collectPages((after?: number) =>
        gateway(routes.roomQueue(roomId), ticketPage, {
          bearer,
          query: pageQuery(100, after),
        }),
      ),
      currentTicket(roomId, bearer),
    ]);

    const currentProgress = current
      ? await gateway(routes.progress(current.visitId), visitProgress, {
          bearer,
        })
      : null;

    const encounter =
      currentProgress?.rooms.find(
        (room) => room.encounterId === current?.encounterId,
      ) ?? null;

    return { tickets, current, encounter };
  });
}

export async function eligibleDoctors() {
  return authorized('rooms', (bearer) =>
    collectPages((after?: string) =>
      gateway(routes.doctors, doctorPage, {
        bearer,
        query: pageQuery(20, after),
      }),
    ),
  );
}

export async function roomCommand(input: unknown) {
  return authorized('rooms', (bearer) => {
    const { roomId, requestId } = z
      .object({ roomId: id, requestId: id })
      .parse(input);

    return gateway(routes.callRoom(roomId), roomTicket.nullable(), {
      bearer,
      body: { requestId },
    });
  });
}

export async function changeRoomTicket(input: unknown) {
  return authorized('rooms', (bearer) => {
    const { roomId, ticketId, action, expectedChangedAt } = z
      .object({
        roomId: id,
        ticketId: id,
        action: z.enum(['miss', 'recover']),
        expectedChangedAt: instant,
      })
      .parse(input);

    return gateway(routes.changeTicket(roomId, ticketId, action), roomTicket, {
      bearer,
      body: { expectedChangedAt },
    });
  });
}

export async function assignRoomDoctor(input: unknown) {
  return authorized('rooms', (bearer) => {
    const { encounterId, ...body } = z
      .object({ encounterId: id, doctorId: id, expectedUpdatedAt: instant })
      .parse(input);

    return gateway(routes.physician(encounterId), progress, { bearer, body });
  });
}

export async function recordRoomArrival(input: unknown) {
  return authorized('rooms', (bearer) =>
    gateway(routes.arrival(id.parse(input)), progress, { bearer }),
  );
}

export async function skipUnstartedRoom(input: unknown) {
  return authorized('rooms', (bearer) => {
    const { encounterId, reason } = z
      .object({
        encounterId: id,
        reason: z
          .string()
          .trim()
          .min(1)
          .max(500)
          .regex(/^[^\u0000]+$/u),
      })
      .parse(input);

    return gateway(routes.skipRoom(encounterId), progress, {
      bearer,
      body: { reason },
    });
  });
}
