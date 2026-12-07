"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import type { FormState } from "@/lib/form";
import { Alert } from "@/components/Alert";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    loginAction,
    {},
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}

      <div>
        <label className="label" htmlFor="email">
          Email kerja
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            maxLength={200}
            placeholder="nama@banyubiru.id"
            className="input pl-9"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="password">
          Kata sandi
        </label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            maxLength={200}
            placeholder="••••••••"
            className="input px-9"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted"
            aria-label={
              showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
            }
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary w-full"
        aria-busy={pending}
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? "Memeriksa…" : "Masuk"}
      </button>

      <p className="pt-1 text-center text-[0.7rem] leading-relaxed text-muted">
        Akun dibuat oleh Admin. Lupa kata sandi? Hubungi Admin perusahaan.
      </p>
    </form>
  );
}
