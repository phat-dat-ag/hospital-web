import { z } from 'zod';

import { medication } from '@/features/clinical/contracts';
import { id, instant, quoteToken } from '@/features/outpatient/contracts';

export const settledVisit = z.object({
  visitId: id,
  registrationDate: z.iso.date(),
  receptionNumber: z.int().positive(),
  settledAt: instant,
});

const prescribedItem = z.object({
  itemId: id,
  itemNumber: z.int().positive(),
  medication,
  quantity: z.number().positive(),
  quantityUnit: z.string(),
});

const price = z.int().nonnegative();

const pricedItem = z.object({
  item: prescribedItem,
  unitPriceVnd: price.nullish(),
  lineTotalVnd: price.nullish(),
});

export const prescription = z.object({
  prescriptionId: id,
  prescriptionNumber: z.string(),
  roomCode: z.string(),
  roomName: z.string(),
  signedAt: instant,
  purchaseStatus: z.enum(['available', 'dispensed', 'sale_pending']),
  items: z.array(prescribedItem),
});

export const purchaseReview = z.object({
  visitId: id,
  prescription,
  prices: z.array(pricedItem),
  totalVnd: price.nullish(),
  blockers: z.array(z.object({ itemId: id.nullish(), code: z.string() })),
  canPurchase: z.boolean(),
  reviewToken: quoteToken.nullish(),
});

export const saleReceipt = z.object({
  saleId: id,
  prescriptionId: id,
  prescriptionNumber: z.string(),
  roomCode: z.string(),
  completedAt: instant,
  paidVnd: price,
  paymentReference: z.string(),
  items: z.array(pricedItem),
});

export const purchaseTarget = z.object({ visitId: id, prescriptionId: id });

export const purchaseCommand = purchaseTarget.extend({
  requestId: id,
  reviewToken: quoteToken,
});

export type SettledVisit = z.infer<typeof settledVisit>;

export type Prescription = z.infer<typeof prescription>;

export type PurchaseReview = z.infer<typeof purchaseReview>;

export type SaleReceipt = z.infer<typeof saleReceipt>;

export type PurchaseCommand = z.infer<typeof purchaseCommand>;

export type PricedItem = z.infer<typeof pricedItem>;

export type PrescribedItem = z.infer<typeof prescribedItem>;
