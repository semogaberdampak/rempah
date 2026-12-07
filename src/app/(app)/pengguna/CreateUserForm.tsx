"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
import { createUserAction, type CreateUserState } from "@/app/actions/admin";
import { ROLE_DESCRIPTION, ROLE_LABEL } from "@/lib/rbac";
import type { Role } from "@/lib/types";
import { Alert } from "@/components/Alert";

const ROLES: Role[] = ["KARYAWAN", "HRD", "OWNER", "ADMIN"];

export function CreateUserForm() {
  const [state, action, pending] = useActionState<CreateUserState, FormData>(
    createUserAction,
    {},
  );
  const [copied, setCopied] = useState(false);

  async function copyCredentials() {
    if (!state.credentials) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${state.credentials.email}\nKata sandi: ${state.credentials.password}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_500);
    } catch {
      // Clipboard may be blocked; credentials stay visible for manual copy.
    }
  }

  return (
    <form action={action} className="card space-y-3 p-4">
      <div className="flex items-center gap-1.5">
        <UserPlus className="size-4 text-brand-strong" />
        <h2 className="text-sm font-extrabold">Buat akun baru</h2>
      </div>

      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      {state.credentials && (
        <div className="space-y-2 rounded-xl border border-line bg-surface-2 p-3">
          <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
            Kredensial (sekali tampil)
          </p>
          <p className="break-all text-xs font-semibold">
            {state.credentials.email}
          </p>
          <p className="break-all font-mono text-sm font-bold">
            {state.credentials.password}
          </p>
          <button
            type="button"
            onClick={copyCredentials}
            className="btn btn-ghost btn-sm w-full"
          >
            {copied ? (
              <>
                <Check className="size-3.5" /> Tersalin
              </>
            ) : (
              <>
                <Copy className="size-3.5" /> Salin kredensial
              </>
            )}
          </button>
          <p className="text-[0.65rem] leading-relaxed text-muted">
            Kirimkan ke karyawan lewat kanal internal. Kata sandi tidak dapat
            ditampilkan lagi.
          </p>
        </div>
      )}

      <div>
        <label className="label" htmlFor="full_name">
          Nama lengkap
        </label>
        <input
          id="full_name"
          name="full_name"
          required
          minLength={2}
          maxLength={120}
          className="input"
        />
      </div>

      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          maxLength={200}
          placeholder="nama@banyubiru.id"
          className="input"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="role">
            Role
          </label>
          <select id="role" name="role" className="input" defaultValue="KARYAWAN">
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL[role]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="department">
            Departemen
          </label>
          <input
            id="department"
            name="department"
            maxLength={80}
            placeholder="Dapur / Kasir"
            className="input"
          />
        </div>
      </div>
      <p className="text-[0.65rem] text-muted">
        {ROLE_DESCRIPTION.KARYAWAN} HRD dan Owner mencakup akses karyawan.
      </p>

      <div>
        <label className="label" htmlFor="base_salary">
          Gaji pokok (Rp)
        </label>
        <input
          id="base_salary"
          name="base_salary"
          type="number"
          min={0}
          step="1000"
          defaultValue={0}
          className="input"
        />
      </div>

      <div>
        <label className="label" htmlFor="password">
          Kata sandi (opsional)
        </label>
        <input
          id="password"
          name="password"
          type="text"
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
          placeholder="Kosongkan untuk dibuat otomatis"
          className="input"
        />
        <p className="mt-1 text-[0.65rem] text-muted">
          Minimal 12 karakter, kombinasi huruf besar, kecil, angka, dan simbol.
        </p>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <UserPlus className="size-4" />
        )}
        {pending ? "Membuat akun…" : "Buat akun"}
      </button>
    </form>
  );
}
