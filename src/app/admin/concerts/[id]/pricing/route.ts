import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPricing, type PriceRow } from "@/lib/concertPricing";

class PricingError extends Error {}

function validMoney(value: unknown): value is string {
  return typeof value === "string" && /^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= 99999999.99;
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  await requireAdmin();
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const sameHost = origin === `https://${host}` || origin === `http://${host}`;
  if (!sameHost || !request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ ok: false, message: "คำขอบันทึกไม่ถูกต้อง" }, { status: 403 });
  }
  const concertId = params.id;
  const payload = await request.json().catch(() => null);
  if (!Array.isArray(payload?.rows) || typeof payload.version !== "string") {
    return NextResponse.json({ ok: false, message: "ข้อมูลตารางไม่ครบ" }, { status: 400 });
  }
  const { rows, version }: { rows: PriceRow[]; version: string } = payload;
  try {
    const snapshot = await prisma.$transaction(async tx => {
      // Serialize editors of this concert, including the first edit of an empty table.
      const concert = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Concert" WHERE id = ${concertId} FOR UPDATE`;
      if (!concert.length) throw new PricingError("ไม่พบคอนเสิร์ตนี้");
      const current = await readPricing(tx, concertId);
      if (current.version !== version) throw new PricingError("ตารางมีการเปลี่ยนแปลง กรุณารีเฟรชหน้าเพื่อตรวจราคาล่าสุดก่อนบันทึก");
      const previous = new Map(current.rows.map(r => [r.id, r]));
      const retained = new Set<string>();
      const planIds = new Set<string>();
      for (const [index, row] of rows.entries()) {
        if (typeof row.id !== "string" || retained.has(row.id) || (!row.id.startsWith("new-") && !previous.has(row.id))) {
          throw new PricingError("ข้อมูลโซนไม่ตรงกับคอนเสิร์ตนี้ กรุณารีเฟรชหน้า");
        }
        retained.add(row.id);
        if (!validMoney(row.price) || !validMoney(row.down)) throw new PricingError(`ตรวจราคาบัตรและเงินดาวน์ในแถวที่ ${index + 1}`);
        const prior = previous.get(row.id);
        const name = row.name.trim() || `฿${Number(row.price).toLocaleString("th-TH")}`;
        const data = { name, price: row.price, downAmount: row.down };
        let tierId = row.id;
        if (!prior) {
          const tier = await tx.ticketTier.create({ data: { ...data, concertId, sortOrder: index } });
          tierId = tier.id;
        } else {
          await tx.ticketTier.update({ where: { id: tierId }, data: { ...data, sortOrder: index } });
        }

        const additions = [];
        for (const plan of row.plans) {
          if (!Number.isInteger(plan.weeks) || plan.weeks < 1 || plan.weeks > 2147483647 || !validMoney(plan.amount)) {
            throw new PricingError(`ตรวจจำนวนงวดและยอดผ่อนในโซน ${name}`);
          }
          if (Math.round(Number(row.down) * 100) + plan.weeks * Math.round(Number(plan.amount) * 100) > 9999999999) throw new PricingError(`ยอดรวมแผนผ่อนในโซน ${name} สูงเกินกว่าที่บันทึกได้`);
          if (plan.id === null) {
            additions.push({ tierId, weeks: plan.weeks, weeklyAmount: plan.amount });
          } else {
            const oldPlan = prior?.plans.find(p => p.id === plan.id);
            if (!oldPlan || oldPlan.weeks !== plan.weeks || planIds.has(plan.id)) throw new PricingError("แผนผ่อนไม่ตรงกับโซน กรุณารีเฟรชหน้า");
            planIds.add(plan.id);
            if (Number(oldPlan.amount) !== Number(plan.amount)) {
              await tx.installmentPlan.update({ where: { id: plan.id }, data: { weeklyAmount: plan.amount } });
            }
          }
        }
        if (additions.length) await tx.installmentPlan.createMany({ data: additions });
        const removed = prior?.plans.flatMap(p => p.id && !planIds.has(p.id) ? [p.id] : []) ?? [];
        if (removed.length) await tx.installmentPlan.updateMany({ where: { tierId, id: { in: removed } }, data: { isActive: false } });
      }

      const removedTiers = current.rows.filter(r => !retained.has(r.id)).map(r => r.id);
      if (removedTiers.length) {
        await tx.installmentPlan.updateMany({ where: { tierId: { in: removedTiers }, isActive: true }, data: { isActive: false } });
        await tx.ticketTier.updateMany({ where: { concertId, id: { in: removedTiers } }, data: { isActive: false } });
      }
      return readPricing(tx, concertId);
    }, { timeout: 30000 });
    revalidatePath(`/admin/concerts/${concertId}`);
    revalidatePath(`/concerts/${concertId}`);
    revalidatePath("/admin/concerts");
    revalidatePath("/concerts");
    revalidatePath("/dashboard");
    return NextResponse.json({ ok: true, snapshot });
  } catch (error) {
    if (!(error instanceof PricingError)) console.error("Failed to save concert pricing", error);
    return NextResponse.json({ ok: false, message: error instanceof PricingError ? error.message : "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง" }, { status: error instanceof PricingError ? 409 : 500 });
  }
}
