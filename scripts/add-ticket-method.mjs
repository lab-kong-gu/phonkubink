// One-off backfill: add "จองคิวกดบัตร" to every existing concert's
// ticketMethods list. New concerts get it from the Prisma default already —
// this is only for concerts created before the option existed.
//
//   node scripts/add-ticket-method.mjs
//
// Safe to re-run: concerts that already have the option are skipped.

import { PrismaClient } from "@prisma/client";

const NEW_METHOD = "จองคิวกดบัตร";
const prisma = new PrismaClient();

const concerts = await prisma.concert.findMany({ select: { id: true, name: true, ticketMethods: true } });
let updated = 0;

for (const c of concerts) {
  if (c.ticketMethods.includes(NEW_METHOD)) continue;
  await prisma.concert.update({
    where: { id: c.id },
    data: { ticketMethods: [...c.ticketMethods, NEW_METHOD] },
  });
  console.log(`+ ${c.name}`);
  updated++;
}

console.log(`\nเพิ่ม "${NEW_METHOD}" ให้ ${updated}/${concerts.length} คอนเสิร์ต`);
await prisma.$disconnect();
