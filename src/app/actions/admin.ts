"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ROLE_LABEL } from "@/lib/rbac";
import type { Role } from "@/lib/types";

export type CreateUserState = {
  error?: string;
  success?: string;
  credentials?: { email: string; password: string };
};

const roleSchema = z.enum(["KARYAWAN", "HRD", "OWNER", "ADMIN"]);

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  email: z.email("Email tidak valid.").max(200),
  role: roleSchema,
  department: z.string().trim().max(80).optional(),
  base_salary: z.coerce.number().min(0).max(1_000_000_000),
  password: z.string().max(72).optional(),
});

const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const PASSWORD_SYMBOLS = "!@#$%&*";

function generatePassword(length = 16): string {
  const chars: string[] = [
    "A",
    "a",
    String(randomInt(2, 10)),
    PASSWORD_SYMBOLS[randomInt(0, PASSWORD_SYMBOLS.length)],
  ];
  while (chars.length < length) {
    chars.push(PASSWORD_ALPHABET[randomInt(0, PASSWORD_ALPHABET.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function validatePassword(password: string): boolean {
  return (
    password.length >= 12 &&
    password.length <= 72 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export async function createUserAction(
  _prev: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const auth = await requireRole("ADMIN");
  const parsed = createUserSchema.safeParse({
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    role: String(formData.get("role") ?? ""),
    department: String(formData.get("department") ?? ""),
    base_salary: String(formData.get("base_salary") ?? "0"),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const rawPassword = parsed.data.password?.trim() ?? "";
  const password = rawPassword || generatePassword();
  if (rawPassword && !validatePassword(rawPassword)) {
    return {
      error:
        "Kata sandi minimal 12 karakter dan harus memuat huruf besar, huruf kecil, angka, dan simbol.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password,
    email_confirm: true,
    app_metadata: { provisioned: true },
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (error || !data.user) {
    return {
      error:
        error?.message.includes("already")
          ? "Email sudah terdaftar."
          : "Gagal membuat akun. Periksa kembali data.",
    };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      role: parsed.data.role,
      department: parsed.data.department || null,
      base_salary: parsed.data.base_salary,
    })
    .eq("id", data.user.id);

  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "Gagal menyiapkan profil. Akun dibatalkan." };
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "user.create",
    entity: "profiles",
    entity_id: data.user.id,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  revalidatePath("/pengguna");
  return {
    success: `Akun ${parsed.data.full_name} dibuat sebagai ${ROLE_LABEL[parsed.data.role as Role]}. Salin kata sandi sekarang — hanya ditampilkan sekali.`,
    credentials: { email: parsed.data.email, password },
  };
}

export async function updateUserRoleAction(formData: FormData) {
  const auth = await requireRole("ADMIN");
  const parsed = z
    .object({ user_id: z.uuid(), role: roleSchema })
    .safeParse({
      user_id: String(formData.get("user_id") ?? ""),
      role: String(formData.get("role") ?? ""),
    });

  if (!parsed.success) {
    redirect("/pengguna?error=" + encodeURIComponent("Data role tidak valid."));
  }

  if (
    parsed.data.user_id === auth.profile.id &&
    parsed.data.role !== "ADMIN"
  ) {
    redirect(
      "/pengguna?error=" +
        encodeURIComponent("Anda tidak dapat menurunkan role akun sendiri."),
    );
  }

  const admin = createSupabaseAdminClient();

  if (parsed.data.role !== "ADMIN") {
    const { data: target } = await admin
      .from("profiles")
      .select("role")
      .eq("id", parsed.data.user_id)
      .maybeSingle();

    if (target?.role === "ADMIN") {
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "ADMIN")
        .eq("is_active", true);

      if ((count ?? 0) <= 1) {
        redirect(
          "/pengguna?error=" +
            encodeURIComponent("Minimal harus ada satu Admin aktif."),
        );
      }
    }
  }

  const { error } = await admin
    .from("profiles")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.user_id);

  if (error) {
    redirect(
      "/pengguna?error=" + encodeURIComponent("Gagal memperbarui role."),
    );
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "user.role_update",
    entity: "profiles",
    entity_id: parsed.data.user_id,
    metadata: { role: parsed.data.role },
  });

  revalidatePath("/pengguna");
  redirect(
    "/pengguna?ok=" +
      encodeURIComponent(
        `Role diubah menjadi ${ROLE_LABEL[parsed.data.role as Role]}.`,
      ),
  );
}

export async function toggleUserActiveAction(formData: FormData) {
  const auth = await requireRole("ADMIN");
  const parsed = z
    .object({ user_id: z.uuid(), active: z.enum(["0", "1"]) })
    .safeParse({
      user_id: String(formData.get("user_id") ?? ""),
      active: String(formData.get("active") ?? ""),
    });

  if (!parsed.success) {
    redirect("/pengguna?error=" + encodeURIComponent("Data tidak valid."));
  }

  const activate = parsed.data.active === "1";
  if (parsed.data.user_id === auth.profile.id && !activate) {
    redirect(
      "/pengguna?error=" +
        encodeURIComponent("Anda tidak dapat menonaktifkan akun sendiri."),
    );
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ is_active: activate })
    .eq("id", parsed.data.user_id);

  if (error) {
    redirect(
      "/pengguna?error=" + encodeURIComponent("Gagal mengubah status akun."),
    );
  }

  // Revoke sessions at the auth layer too, not just in the profile.
  await admin.auth.admin.updateUserById(parsed.data.user_id, {
    ban_duration: activate ? "none" : "876000h",
  });

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: activate ? "user.activate" : "user.deactivate",
    entity: "profiles",
    entity_id: parsed.data.user_id,
  });

  revalidatePath("/pengguna");
  redirect(
    "/pengguna?ok=" +
      encodeURIComponent(activate ? "Akun diaktifkan." : "Akun dinonaktifkan."),
  );
}

export async function updateUserSalaryAction(formData: FormData) {
  const auth = await requireRole("ADMIN");
  const parsed = z
    .object({
      user_id: z.uuid(),
      base_salary: z.coerce.number().min(0).max(1_000_000_000),
      department: z.string().trim().max(80).optional(),
    })
    .safeParse({
      user_id: String(formData.get("user_id") ?? ""),
      base_salary: String(formData.get("base_salary") ?? ""),
      department: String(formData.get("department") ?? ""),
    });

  if (!parsed.success) {
    redirect("/pengguna?error=" + encodeURIComponent("Data tidak valid."));
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({
      base_salary: parsed.data.base_salary,
      department: parsed.data.department || null,
    })
    .eq("id", parsed.data.user_id);

  if (error) {
    redirect(
      "/pengguna?error=" + encodeURIComponent("Gagal menyimpan data gaji."),
    );
  }

  await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    action: "user.salary_update",
    entity: "profiles",
    entity_id: parsed.data.user_id,
    metadata: { base_salary: parsed.data.base_salary },
  });

  revalidatePath("/pengguna");
  revalidatePath("/payroll");
  redirect("/pengguna?ok=" + encodeURIComponent("Data gaji diperbarui."));
}
