"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function ok(path: string, message: string): never {
  redirect(`${path}?ok=${encodeURIComponent(message)}`);
}

const reviewSchema = z.object({
  id: z.uuid(),
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function reviewOvertimeAction(formData: FormData) {
  const auth = await requireRole(...STAFF_ROLES);
  const parsed = reviewSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });

  if (!parsed.success) fail("/approval", "Data persetujuan tidak valid.");

  const { error } = await auth.supabase.rpc("fn_review_overtime", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
  });

  if (error) fail("/approval", error.message);

  revalidatePath("/approval");
  revalidatePath("/payroll");
  revalidatePath("/dashboard");
  ok(
    "/approval",
    parsed.data.status === "APPROVED"
      ? "Pengajuan lembur disetujui."
      : "Pengajuan lembur ditolak.",
  );
}

export async function reviewLeaveAction(formData: FormData) {
  const auth = await requireRole(...STAFF_ROLES);
  const parsed = reviewSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });

  if (!parsed.success) fail("/approval", "Data persetujuan tidak valid.");

  const { error } = await auth.supabase.rpc("fn_review_leave", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
  });

  if (error) fail("/approval", error.message);

  revalidatePath("/approval");
  revalidatePath("/cuti");
  revalidatePath("/payroll");
  ok(
    "/approval",
    parsed.data.status === "APPROVED"
      ? "Pengajuan cuti/izin disetujui."
      : "Pengajuan cuti/izin ditolak.",
  );
}

const allowanceSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Nama tunjangan wajib diisi.").max(80),
  kind: z.enum(["FIXED", "PERCENT"]),
  amount: z.coerce.number().min(0, "Nominal tidak boleh negatif.").max(1_000_000_000),
  description: z.string().trim().max(200).optional(),
  is_active: z.boolean(),
});

export async function saveAllowanceAction(formData: FormData) {
  const auth = await requireRole(...STAFF_ROLES);

  const idRaw = String(formData.get("id") ?? "");
  const parsed = allowanceSchema.safeParse({
    id: idRaw || undefined,
    name: String(formData.get("name") ?? ""),
    kind: String(formData.get("kind") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    description: String(formData.get("description") ?? ""),
    is_active: formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    fail("/tunjangan", parsed.error.issues[0]?.message ?? "Data tidak valid.");
  }

  const admin = createSupabaseAdminClient();
  const payload = {
    name: parsed.data.name,
    kind: parsed.data.kind,
    amount: parsed.data.amount,
    description: parsed.data.description || null,
    is_active: parsed.data.is_active,
  };

  if (parsed.data.id) {
    const { error } = await admin
      .from("allowances")
      .update(payload)
      .eq("id", parsed.data.id);
    if (error) {
      fail(
        "/tunjangan",
        error.code === "23505"
          ? "Nama tunjangan sudah dipakai."
          : "Gagal menyimpan tunjangan.",
      );
    }
  } else {
    const { error } = await admin.from("allowances").insert(payload);
    if (error) {
      fail(
        "/tunjangan",
        error.code === "23505"
          ? "Nama tunjangan sudah dipakai."
          : "Gagal menyimpan tunjangan.",
      );
    }
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: parsed.data.id ? "allowance.update" : "allowance.create",
    entity: "allowances",
    entity_id: parsed.data.id ?? parsed.data.name,
    metadata: payload,
  });

  revalidatePath("/tunjangan");
  revalidatePath("/payroll");
  ok("/tunjangan", "Tunjangan disimpan.");
}

export async function deleteAllowanceAction(formData: FormData) {
  const auth = await requireRole(...STAFF_ROLES);
  const id = z.uuid().safeParse(String(formData.get("id") ?? ""));
  if (!id.success) fail("/tunjangan", "Data tidak valid.");

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("allowances").delete().eq("id", id.data);
  if (error) fail("/tunjangan", "Gagal menghapus tunjangan.");

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "allowance.delete",
    entity: "allowances",
    entity_id: id.data,
  });

  revalidatePath("/tunjangan");
  revalidatePath("/payroll");
  ok("/tunjangan", "Tunjangan dihapus.");
}

const officeSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2, "Nama lokasi minimal 2 karakter.").max(120),
  address: z.string().trim().max(300).optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius_m: z.coerce.number().int().min(20).max(2000),
  max_accuracy_m: z.coerce.number().int().min(10).max(500),
  work_start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  work_end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  late_grace_minutes: z.coerce.number().int().min(0).max(120),
  map_url: z.union([z.url().refine((u) => u.startsWith("https://")), z.literal("")]),
});

export async function saveOfficeAction(formData: FormData) {
  const auth = await requireRole("ADMIN");
  const parsed = officeSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: String(formData.get("name") ?? ""),
    address: String(formData.get("address") ?? ""),
    lat: String(formData.get("lat") ?? ""),
    lng: String(formData.get("lng") ?? ""),
    radius_m: String(formData.get("radius_m") ?? ""),
    max_accuracy_m: String(formData.get("max_accuracy_m") ?? ""),
    work_start: String(formData.get("work_start") ?? ""),
    work_end: String(formData.get("work_end") ?? ""),
    late_grace_minutes: String(formData.get("late_grace_minutes") ?? ""),
    map_url: String(formData.get("map_url") ?? ""),
  });

  if (!parsed.success) {
    fail("/lokasi", parsed.error.issues[0]?.message ?? "Data tidak valid.");
  }

  if (parsed.data.work_end <= parsed.data.work_start) {
    fail("/lokasi", "Jam pulang harus setelah jam masuk.");
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("offices")
    .update({
      name: parsed.data.name,
      address: parsed.data.address || null,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      radius_m: parsed.data.radius_m,
      max_accuracy_m: parsed.data.max_accuracy_m,
      work_start: parsed.data.work_start,
      work_end: parsed.data.work_end,
      late_grace_minutes: parsed.data.late_grace_minutes,
      map_url: parsed.data.map_url || null,
    })
    .eq("id", parsed.data.id);

  if (error) fail("/lokasi", "Gagal menyimpan lokasi kantor.");

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "office.update",
    entity: "offices",
    entity_id: parsed.data.id,
    metadata: { name: parsed.data.name, radius_m: parsed.data.radius_m },
  });

  revalidatePath("/lokasi");
  revalidatePath("/login");
  revalidatePath("/dashboard");
  ok("/lokasi", "Pengaturan lokasi disimpan.");
}
