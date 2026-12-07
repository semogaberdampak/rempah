"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { localInputToISO } from "@/lib/time";
import type { FormState } from "@/lib/form";

const httpsUrl = z
  .url("URL harus valid.")
  .refine((value) => value.startsWith("https://"), "URL wajib memakai https://");

const promoPayloadSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, "Judul promo wajib diisi.").max(120),
  description: z.string().trim().max(500).optional(),
  image_url: httpsUrl,
  map_url: httpsUrl,
  starts_at: z.string().max(20).optional(),
  ends_at: z.string().max(20).optional(),
  is_active: z.boolean(),
});

export async function savePromoAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const auth = await requireRole("OWNER", "ADMIN");

  const idRaw = String(formData.get("id") ?? "");
  const parsed = promoPayloadSchema.safeParse({
    id: idRaw || undefined,
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    image_url: String(formData.get("image_url") ?? ""),
    map_url: String(formData.get("map_url") ?? ""),
    starts_at: String(formData.get("starts_at") ?? ""),
    ends_at: String(formData.get("ends_at") ?? ""),
    is_active: formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const startsAt = parsed.data.starts_at
    ? localInputToISO(parsed.data.starts_at)
    : null;
  const endsAt = parsed.data.ends_at
    ? localInputToISO(parsed.data.ends_at)
    : null;

  if (parsed.data.starts_at && !startsAt) {
    return { error: "Waktu mulai promo tidak valid." };
  }
  if (parsed.data.ends_at && !endsAt) {
    return { error: "Waktu selesai promo tidak valid." };
  }
  if (startsAt && endsAt && endsAt <= startsAt) {
    return { error: "Waktu selesai harus setelah waktu mulai." };
  }

  const payload = {
    title: parsed.data.title,
    description: parsed.data.description || null,
    image_url: parsed.data.image_url,
    map_url: parsed.data.map_url,
    starts_at: startsAt,
    ends_at: endsAt,
    is_active: parsed.data.is_active,
  };

  const admin = createSupabaseAdminClient();

  if (parsed.data.id) {
    const { error } = await admin
      .from("promos")
      .update(payload)
      .eq("id", parsed.data.id);
    if (error) return { error: "Gagal memperbarui promo." };
  } else {
    const { error } = await admin
      .from("promos")
      .insert({ ...payload, created_by: auth.profile.id });
    if (error) return { error: "Gagal menyimpan promo." };
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: parsed.data.id ? "promo.update" : "promo.create",
    entity: "promos",
    entity_id: parsed.data.id ?? parsed.data.title,
    metadata: { title: parsed.data.title, is_active: parsed.data.is_active },
  });

  revalidatePath("/login");
  revalidatePath("/promo");
  redirect("/promo?ok=" + encodeURIComponent("Promo disimpan."));
}

export async function deletePromoAction(formData: FormData) {
  const auth = await requireRole("OWNER", "ADMIN");
  const parsed = z.uuid().safeParse(String(formData.get("id") ?? ""));

  if (!parsed.success) {
    redirect("/promo?error=" + encodeURIComponent("Data promo tidak valid."));
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("promos").delete().eq("id", parsed.data);

  if (error) {
    redirect("/promo?error=" + encodeURIComponent("Gagal menghapus promo."));
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "promo.delete",
    entity: "promos",
    entity_id: parsed.data,
  });

  revalidatePath("/login");
  revalidatePath("/promo");
  redirect("/promo?ok=" + encodeURIComponent("Promo dihapus."));
}
