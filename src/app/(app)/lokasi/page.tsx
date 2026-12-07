import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import type { Office } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { OfficeForm } from "./OfficeForm";

export const metadata: Metadata = { title: "Lokasi kantor" };

export default async function OfficePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireRole("ADMIN");

  const { data } = await supabase
    .from("offices")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const office = data as Office | null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lokasi & geofence"
        subtitle="Titik, radius, dan jam kerja"
      />

      {params.ok && <Alert tone="success">{params.ok.slice(0, 200)}</Alert>}
      {params.error && <Alert tone="error">{params.error.slice(0, 200)}</Alert>}

      <Alert tone="info">
        Validasi radius dijalankan di database (bukan hanya browser), sehingga
        koordinat palsu dari klien tetap ditolak. Perbarui titik ini saat
        kantor pindah.
      </Alert>

      {office ? (
        <OfficeForm office={office} />
      ) : (
        <div className="card p-6 text-center text-sm text-muted">
          Lokasi kantor belum tersedia. Jalankan migrasi database terlebih
          dahulu.
        </div>
      )}
    </div>
  );
}
