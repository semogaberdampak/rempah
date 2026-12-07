"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { jakartaToISO, todayJakarta } from "@/lib/time";
import type { FormState } from "@/lib/form";

export type GeoResult = { error?: string; success?: string };

const geoInput = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(10_000),
});

function friendlyDbError(message: string): string {
  if (message.includes("duplicate key")) {
    return "Presensi hari ini sudah tercatat.";
  }
  return message;
}

async function runClock(
  functionName: "fn_clock_in" | "fn_clock_out",
  input: unknown,
): Promise<GeoResult> {
  const auth = await requireAuth();
  const parsed = geoInput.safeParse(input);

  if (!parsed.success) {
    return {
      error:
        "Lokasi perangkat tidak valid. Aktifkan GPS dan izinkan akses lokasi.",
    };
  }

  if (!checkRateLimit(`clock:${auth.profile.id}`, 12, 60_000)) {
    return { error: "Terlalu sering mencoba. Tunggu sebentar." };
  }

  const { error } = await auth.supabase.rpc(functionName, {
    p_lat: parsed.data.lat,
    p_lng: parsed.data.lng,
    p_accuracy: parsed.data.accuracy,
  });

  if (error) {
    return { error: friendlyDbError(error.message) };
  }

  revalidatePath("/dashboard");
  revalidatePath("/riwayat");

  return {
    success:
      functionName === "fn_clock_in"
        ? "Presensi masuk tercatat. Selamat bekerja!"
        : "Presensi pulang tercatat. Terima kasih!",
  };
}

export async function clockInAction(input: {
  lat: number;
  lng: number;
  accuracy: number;
}): Promise<GeoResult> {
  return runClock("fn_clock_in", input);
}

export async function clockOutAction(input: {
  lat: number;
  lng: number;
  accuracy: number;
}): Promise<GeoResult> {
  return runClock("fn_clock_out", input);
}

const overtimeSchema = z.object({
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reason: z.string().trim().min(3, "Alasan minimal 3 karakter.").max(500),
});

export async function submitOvertimeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const auth = await requireAuth();
  const parsed = overtimeSchema.safeParse({
    work_date: String(formData.get("work_date") ?? ""),
    start_time: String(formData.get("start_time") ?? ""),
    end_time: String(formData.get("end_time") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const today = todayJakarta();
  if (parsed.data.work_date > today) {
    return { error: "Tanggal lembur tidak boleh di masa depan." };
  }

  const startAt = jakartaToISO(parsed.data.work_date, parsed.data.start_time);
  const endAt = jakartaToISO(parsed.data.work_date, parsed.data.end_time);
  if (!startAt || !endAt) {
    return { error: "Jam lembur tidak valid." };
  }

  const minutes = Math.round(
    (new Date(endAt).getTime() - new Date(startAt).getTime()) / 60_000,
  );
  if (minutes < 15) {
    return { error: "Durasi lembur minimal 15 menit." };
  }
  if (minutes > 720) {
    return { error: "Durasi lembur maksimal 12 jam." };
  }

  if (!checkRateLimit(`overtime:${auth.profile.id}`, 5, 60_000)) {
    return { error: "Terlalu sering mengirim. Tunggu sebentar." };
  }

  const { error } = await auth.supabase.from("overtime_requests").insert({
    user_id: auth.profile.id,
    work_date: parsed.data.work_date,
    start_at: startAt,
    end_at: endAt,
    minutes,
    reason: parsed.data.reason,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Sudah ada pengajuan lembur untuk tanggal tersebut." };
    }
    return { error: "Gagal menyimpan pengajuan. Coba lagi." };
  }

  revalidatePath("/lembur");
  revalidatePath("/approval");
  return { success: "Pengajuan lembur terkirim dan menunggu persetujuan HRD." };
}

const leaveSchema = z.object({
  type: z.enum(["CUTI", "IZIN", "SAKIT"]),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3, "Alasan minimal 3 karakter.").max(500),
});

export async function submitLeaveAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const auth = await requireAuth();
  const parsed = leaveSchema.safeParse({
    type: String(formData.get("type") ?? ""),
    start_date: String(formData.get("start_date") ?? ""),
    end_date: String(formData.get("end_date") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { start_date, end_date } = parsed.data;
  if (end_date < start_date) {
    return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  const start = new Date(`${start_date}T00:00:00+07:00`);
  const end = new Date(`${end_date}T00:00:00+07:00`);
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (days < 1 || days > 90) {
    return { error: "Rentang pengajuan harus antara 1 dan 90 hari." };
  }

  if (!checkRateLimit(`leave:${auth.profile.id}`, 5, 60_000)) {
    return { error: "Terlalu sering mengirim. Tunggu sebentar." };
  }

  const { count } = await auth.supabase
    .from("leave_requests")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.profile.id)
    .in("status", ["PENDING", "APPROVED"])
    .lte("start_date", end_date)
    .gte("end_date", start_date);

  if (count && count > 0) {
    return { error: "Tanggal tersebut sudah punya pengajuan aktif." };
  }

  const { error } = await auth.supabase.from("leave_requests").insert({
    user_id: auth.profile.id,
    type: parsed.data.type,
    start_date,
    end_date,
    days,
    reason: parsed.data.reason,
  });

  if (error) {
    return { error: "Gagal menyimpan pengajuan. Coba lagi." };
  }

  revalidatePath("/cuti");
  revalidatePath("/approval");
  revalidatePath("/payroll");
  return { success: "Pengajuan terkirim dan menunggu persetujuan HRD." };
}
