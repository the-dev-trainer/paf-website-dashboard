import type { Booking } from "../types";

/** A client may cancel this many planned sessions per pack, no more. */
export const MAX_CLIENT_CANCELLATIONS = 2;

/** Cancellations made by the client on one pack (coach cancellations never count). */
export const clientCancellations = (bookings: Booking[], packId: string) =>
  bookings.filter((b) => b.packId === packId && b.status === "cancelled" && b.cancelledBy === "client").length;

export type CancellationAllowance = {
  used: number;
  max: number;
  left: number;
  /** True once the client has used every cancellation on the pack. */
  locked: boolean;
};

export function cancellationAllowance(bookings: Booking[], packId: string): CancellationAllowance {
  const used = clientCancellations(bookings, packId);
  const left = Math.max(0, MAX_CLIENT_CANCELLATIONS - used);
  return { used, max: MAX_CLIENT_CANCELLATIONS, left, locked: left === 0 };
}

/** Scheduled and still ahead (today counts as upcoming). */
export const isUpcoming = (b: Booking, today: string) => b.status === "scheduled" && b.date >= today;

export const byDateTime = (a: Booking, b: Booking) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

export const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
