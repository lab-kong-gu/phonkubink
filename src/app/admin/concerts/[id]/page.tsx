import Link from "next/link";
import { notFound } from "next/navigation";
import AdminShell from "../../_components/AdminShell";
import ConcertForm from "../../ConcertForm";
import { updateConcert } from "../../actions";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPricing } from "@/lib/concertPricing";
import PricingTable from "./PricingTable";

export const dynamic = "force-dynamic";

export default async function EditConcert({ params }: { params: { id: string } }) {
  await requireAdmin();
  const concert = await prisma.concert.findUnique({ where: { id: params.id } });
  if (!concert) notFound();
  const pricing = await readPricing(prisma, concert.id);

  return (
    <AdminShell active="concerts">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin" className="text-sm text-slate-500 hover:underline">← กลับ</Link>
        <h1 className="mb-6 mt-2 text-2xl font-bold text-brand-navy">แก้ไขคอนเสิร์ต</h1>
        <ConcertForm action={updateConcert} concert={concert} submitLabel="บันทึกข้อมูลคอนเสิร์ต" />
      </div>
      <PricingTable key={concert.id} concertId={concert.id} initial={pricing} />
    </AdminShell>
  );
}
