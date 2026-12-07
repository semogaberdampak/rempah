import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { OWNER_ROLES } from "@/lib/rbac";
import { deletePromoAction } from "@/app/actions/promo";
import { formatDateTimeID } from "@/lib/time";
import type { Promo } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = { title: "Promo" };

export default async function PromoListPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireRole(...OWNER_ROLES);

  const { data } = await supabase
    .from("promos")
    .select("*")
    .order("created_at", { ascending: false });

  const promos = (data ?? []) as Promo[];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Promo"
        subtitle="Tampil di halaman login & beranda"
      />

      {params.ok && <Alert tone="success">{params.ok.slice(0, 200)}</Alert>}
      {params.error && <Alert tone="error">{params.error.slice(0, 200)}</Alert>}

      <Link href="/promo/baru" className="btn btn-primary w-full">
        <Plus className="size-4" /> Buat promo baru
      </Link>

      <Alert tone="info">
        Jika tidak ada promo aktif, halaman login menampilkan peta lokasi kantor
        sebagai placeholder.
      </Alert>

      {promos.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-sm font-semibold">Belum ada promo</p>
          <p className="mt-1 text-xs text-muted">
            Buat promo pertama untuk ditampilkan ke karyawan.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {promos.map((promo) => (
            <li key={promo.id} className="card overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={promo.image_url}
                alt={promo.title}
                className="h-32 w-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{promo.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                      {promo.description || "Tanpa deskripsi"}
                    </p>
                  </div>
                  <span
                    className={`badge shrink-0 ${
                      promo.is_active ? "badge-success" : "badge-neutral"
                    }`}
                  >
                    {promo.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                </div>

                <p className="text-[0.65rem] text-muted">
                  {promo.starts_at
                    ? formatDateTimeID(promo.starts_at)
                    : "Tanpa batas mulai"}{" "}
                  —{" "}
                  {promo.ends_at
                    ? formatDateTimeID(promo.ends_at)
                    : "tanpa batas akhir"}
                </p>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/promo/${promo.id}`}
                    className="btn btn-ghost btn-sm flex-1"
                  >
                    <Pencil className="size-3.5" /> Edit
                  </Link>
                  <a
                    href={promo.map_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm flex-1"
                  >
                    <ExternalLink className="size-3.5" /> Maps
                  </a>
                  <form action={deletePromoAction}>
                    <input type="hidden" name="id" value={promo.id} />
                    <SubmitButton
                      className="btn btn-danger btn-sm"
                      pendingText="…"
                      confirmText={`Hapus promo "${promo.title}"?`}
                    >
                      <Trash2 className="size-3.5" />
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
