"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { uploadPoster, uploadBanner, deleteBannerFile } from "@/lib/storage";

type ConcertStatus = "DRAFT" | "PUBLISHED" | "SOLD_OUT" | "CANCELLED";

function str(v: FormDataEntryValue | null): string | null {
  const s = (v ?? "").toString().trim();
  return s.length ? s : null;
}
function dateOrNull(v: FormDataEntryValue | null): Date | null {
  const s = (v ?? "").toString().trim();
  return s ? new Date(s) : null;
}
// Split a textarea (one option per line) into a trimmed, de-blanked list.
function lines(v: FormDataEntryValue | null): string[] {
  return (v ?? "")
    .toString()
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function concertFields(formData: FormData) {
  return {
    name: (formData.get("name") ?? "").toString().trim(),
    artist: str(formData.get("artist")),
    venue: str(formData.get("venue")),
    eventDate: dateOrNull(formData.get("eventDate")),
    description: str(formData.get("description")),
    status: (formData.get("status") ?? "DRAFT").toString() as ConcertStatus,
  };
}

// Returns the uploaded poster URL, or null if no new file was chosen.
async function posterFromForm(formData: FormData): Promise<string | null> {
  const file = formData.get("poster");
  if (!(file instanceof File) || file.size === 0) return null;
  return uploadPoster(file);
}

// ── Concerts ──
export async function createConcert(formData: FormData) {
  const admin = await requireAdmin();
  const posterUrl = await posterFromForm(formData);
  const concert = await prisma.concert.create({
    data: { ...concertFields(formData), posterUrl, createdById: admin.lineUserId },
  });
  revalidatePath("/admin");
  redirect(`/admin/concerts/${concert.id}`);
}

export async function updateConcert(formData: FormData) {
  await requireAdmin();
  const id = (formData.get("id") ?? "").toString();
  const posterUrl = await posterFromForm(formData);
  await prisma.concert.update({
    where: { id },
    // Only overwrite the poster if a new file was uploaded; otherwise keep the old one.
    data: {
      ...concertFields(formData),
      ...(posterUrl ? { posterUrl } : {}),
      ticketMethods: lines(formData.get("ticketMethods")),
      paymentMethods: lines(formData.get("paymentMethods")),
    },
  });
  revalidatePath("/admin");
  revalidatePath(`/admin/concerts/${id}`);
  redirect("/admin");
}

// ── Promo banners (dashboard hero carousel) ──
export async function addBanner(formData: FormData) {
  await requireAdmin();
  const file = formData.get("image");
  if (file instanceof File && file.size > 0) {
    await uploadBanner(file);
  }
  revalidatePath("/admin/banners");
  revalidatePath("/dashboard");
}

export async function removeBanner(formData: FormData) {
  await requireAdmin();
  const path = (formData.get("path") ?? "").toString();
  if (path) await deleteBannerFile(path);
  revalidatePath("/admin/banners");
  revalidatePath("/dashboard");
}
