import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";

export type PricePlan = { id: string | null; weeks: number; amount: string };
export type PriceRow = { id: string; name: string; price: string; down: string; plans: PricePlan[] };

export async function readPricing(db: Prisma.TransactionClient, concertId: string) {
  const tiers = await db.ticketTier.findMany({
    where: { concertId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { price: "desc" }, { id: "asc" }],
    include: { plans: { where: { isActive: true }, orderBy: [{ weeks: "asc" }, { id: "asc" }] } },
  });
  const rows: PriceRow[] = tiers.map(t => ({
    id: t.id, name: t.name, price: String(t.price), down: String(t.downAmount),
    plans: t.plans.map(p => ({ id: p.id, weeks: p.weeks, amount: String(p.weeklyAmount) })),
  }));
  const version = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
  return { rows, version };
}

export type PricingSnapshot = Awaited<ReturnType<typeof readPricing>>;
