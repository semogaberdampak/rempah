"use client";

import { useActionState, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { savePromoAction } from "@/app/actions/promo";
import { isoToLocalInput } from "@/lib/time";
import type { FormState } from "@/lib/form";
import type { Promo } from "@/lib/types";
import { Alert } from "@/components/Alert";

export function PromoForm({ promo }: { promo?: Promo }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    savePromoAction,
    {},
  );
  const [imageUrl, setImageUrl] = useState(promo?.image_url ?? "");

  return (
    <form action={action} className="space-y-3">
      {promo && <input type="hidden" name="id" value={promo.id} />}

      {state.error && <Alert tone="error">{state.error}</Alert>}

      <div className="card space-y-3 p-4">
        <div>
          <label className="label" htmlFor="title">
            Judul promo
          </label>
          <input
            id="title"
            name="title"
            required
            maxLength={120}
            defaultValue={promo?.title ?? ""}
            placeholder="Contoh: Diskon 20% minggu ini"
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="description">
            Deskripsi
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={500}
            defaultValue={promo?.description ?? ""}
            placeholder="Tampil di pop-up promo halaman login"
            className="input resize-none"
          />
        </div>

        <div>
          <label className="label" htmlFor="image_url">
            URL gambar (https)
          </label>
          <input
            id="image_url"
            name="image_url"
            type="url"
            required
            defaultValue={promo?.image_url ?? ""}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://…/promo.jpg"
            className="input"
          />
        </div>

        {imageUrl.startsWith("https://") && (
          <div className="overflow-hidden rounded-xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Pratinjau promo"
              className="h-32 w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div>
          <label className="label" htmlFor="map_url">
            Link Google Maps saat promo diklik
          </label>
          <input
            id="map_url"
            name="map_url"
            type="url"
            required
            defaultValue={promo?.map_url ?? ""}
            placeholder="https://maps.app.goo.gl/…"
            className="input"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="starts_at">
              Mulai (opsional)
            </label>
            <input
              id="starts_at"
              name="starts_at"
              type="datetime-local"
              defaultValue={isoToLocalInput(promo?.starts_at ?? null)}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="ends_at">
              Selesai (opsional)
            </label>
            <input
              id="ends_at"
              name="ends_at"
              type="datetime-local"
              defaultValue={isoToLocalInput(promo?.ends_at ?? null)}
              className="input"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={promo?.is_active ?? true}
            className="size-4 accent-[var(--brand)]"
          />
          Tampilkan di halaman login & beranda
        </label>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Save className="size-4" />
        )}
        {pending ? "Menyimpan…" : "Simpan promo"}
      </button>
    </form>
  );
}
