import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/rbac";
import {
  toggleUserActiveAction,
  updateUserRoleAction,
  updateUserSalaryAction,
} from "@/app/actions/admin";
import { formatRupiah } from "@/lib/time";
import type { Profile, Role } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import { CreateUserForm } from "./CreateUserForm";

export const metadata: Metadata = { title: "Pengguna" };

const ROLES: Role[] = ["KARYAWAN", "HRD", "OWNER", "ADMIN"];

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase, profile: me } = await requireRole("ADMIN");

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  const profiles = (data ?? []) as Profile[];
  const activeCount = profiles.filter((p) => p.is_active).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pengguna & role"
        subtitle={`${profiles.length} akun · ${activeCount} aktif`}
      />

      {params.ok && <Alert tone="success">{params.ok.slice(0, 200)}</Alert>}
      {params.error && <Alert tone="error">{params.error.slice(0, 200)}</Alert>}

      <CreateUserForm />

      <section>
        <p className="section-title mb-2">Semua akun</p>
        <ul className="space-y-2">
          {profiles.map((user) => (
            <li key={user.id} className="card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[0.8rem] font-bold">
                    {user.full_name}
                    {user.id === me.id && (
                      <span className="ml-1 text-[0.6rem] text-muted">(Anda)</span>
                    )}
                  </p>
                  <p className="truncate text-[0.65rem] text-muted">
                    {user.email}
                  </p>
                  <p className="mt-0.5 text-[0.65rem] text-muted">
                    {user.employee_code}
                    {user.department ? ` · ${user.department}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="badge badge-brand">
                    {ROLE_LABEL[user.role]}
                  </span>
                  <span
                    className={`badge ${
                      user.is_active ? "badge-success" : "badge-neutral"
                    }`}
                  >
                    {user.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
              </div>

              <div className="mt-2.5 space-y-2 rounded-xl bg-surface-2 p-2.5">
                <form
                  action={updateUserRoleAction}
                  className="flex items-end gap-2"
                >
                  <input type="hidden" name="user_id" value={user.id} />
                  <div className="flex-1">
                    <label className="label">Role</label>
                    <select
                      name="role"
                      defaultValue={user.role}
                      className="input"
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABEL[role]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <SubmitButton
                    className="btn btn-primary btn-sm mb-0.5"
                    pendingText="…"
                  >
                    Simpan
                  </SubmitButton>
                </form>

                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-[0.7rem] font-bold text-muted">
                    <Wallet className="size-3.5" /> Gaji & departemen
                  </summary>
                  <form
                    action={updateUserSalaryAction}
                    className="mt-2 space-y-2"
                  >
                    <input type="hidden" name="user_id" value={user.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="label">Gaji pokok</label>
                        <input
                          name="base_salary"
                          type="number"
                          min={0}
                          step="1000"
                          defaultValue={Number(user.base_salary)}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="label">Departemen</label>
                        <input
                          name="department"
                          maxLength={80}
                          defaultValue={user.department ?? ""}
                          className="input"
                        />
                      </div>
                    </div>
                    <p className="text-[0.65rem] text-muted">
                      Saat ini: {formatRupiah(user.base_salary)}
                    </p>
                    <SubmitButton
                      className="btn btn-primary btn-sm w-full"
                      pendingText="Menyimpan…"
                    >
                      Simpan gaji
                    </SubmitButton>
                  </form>
                </details>

                <form action={toggleUserActiveAction}>
                  <input type="hidden" name="user_id" value={user.id} />
                  <input
                    type="hidden"
                    name="active"
                    value={user.is_active ? "0" : "1"}
                  />
                  <SubmitButton
                    className={`btn btn-sm w-full ${
                      user.is_active ? "btn-danger" : "btn-ghost"
                    }`}
                    pendingText="Memproses…"
                    confirmText={
                      user.is_active
                        ? `Nonaktifkan akun ${user.full_name}? Sesi login akan dicabut.`
                        : undefined
                    }
                  >
                    {user.is_active ? "Nonaktifkan akun" : "Aktifkan akun"}
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Alert tone="info">
        Hanya Admin yang dapat membuat akun dan mengubah role. Perubahan role
        langsung berlaku pada pemeriksaan izin sisi server dan tercatat di audit
        log.
      </Alert>
    </div>
  );
}
