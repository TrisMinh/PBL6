import { z } from "zod";

export const MAX_SEATS_PER_BOOKING = 6;
export const passengerOptions = Array.from(
  { length: MAX_SEATS_PER_BOOKING },
  (_, index) => index + 1,
);
export const bookingPassengerCountSchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_SEATS_PER_BOOKING);
