import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PromoShowcase } from "@/components/PromoShowcase";
import { Alert } from "@/components/Alert";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Promo } from "@/lib/types";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

type PublicOffice = {
  name: string;
  address: string | null;
  map_url: string | null;
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [promoResult, officeResult] = await Promise.all([
    supabase
      .from("promos")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("public_offices").select("*").maybeSingle(),
  ]);

  const promos = (promoResult.data ?? []) as Promo[];
  const office = (officeResult.data ?? null) as PublicOffice | null;

  return (
    <div className="brand-glow relative min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-6 pt-6">
        <header className="flex items-center justify-between">
          <Wordmark />
          <ThemeToggle />
        </header>

        <div className="mt-8">
          <span className="badge badge-brand mb-3">Presensi · Lembur</span>
          <h1 className="text-[1.85rem] font-extrabold leading-[1.15] tracking-tight">
            Presensi harian,
            <br />
            <span className="rounded-md bg-accent px-1.5 text-on-accent">
              tepat waktu.
            </span>
          </h1>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            Check-in dengan GPS, ajukan lembur, dan pantau riwayat — praktis
            dari ponsel.
          </p>
        </div>

        <div className="card mt-6 p-4">
          <div className="mb-4">
            <h2 className="text-base font-extrabold">Masuk ke akun</h2>
            <p className="mt-0.5 text-xs text-muted">
              Karyawan, HRD, Owner, dan Admin.
            </p>
          </div>

          {params.expired && (
            <div className="mb-3">
              <Alert tone="error">
                Sesi berakhir atau akun tidak aktif. Silakan masuk kembali.
              </Alert>
            </div>
          )}

          <LoginForm />
        </div>

        <div className="mt-6">
          <PromoShowcase promos={promos} office={office} />
        </div>

        <footer className="mt-auto flex items-center justify-center gap-1.5 pt-6 text-center text-[0.65rem] font-medium text-muted">
          <ShieldCheck className="size-3.5" />
          Sesi terenkripsi · Presensi tervalidasi lokasi · Aktivitas teraudit
        </footer>
      </div>
    </div>
  );
}
