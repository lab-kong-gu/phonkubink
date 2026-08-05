// Standard option lists for the booking form. These mirror the Prisma defaults
// on Concert.ticketMethods / Concert.paymentMethods (kept in sync by hand —
// schema.prisma can't import a TS constant), surfaced here so the admin form
// can show them as a hint and the backfill script has one source of truth.

export const DEFAULT_TICKET_METHODS = [
  "กดเอง",
  "จ้างร้านอื่นกด",
  "จ้างร้านผ่อนกดบัตร",
  "จองคิวกดบัตร",
] as const;

export const DEFAULT_PAYMENT_METHODS = ["thaiqr", "ลูกค้าชำระเองที่เคาเตอร์"] as const;
