"use client";

import { useEffect, useState } from "react";
import { MapPin, Share2, X } from "lucide-react";
import type { Promo } from "@/lib/types";

type OfficeInfo = {
  name: string;
  address: string | null;
  map_url: string | null;
};

function Card({
  promo,
  onOpen,
}: {
  promo: Promo;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative block w-full overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-[var(--shadow)] transition-transform active:scale-[0.99]"
    >
      {/* Owner-supplied https image; plain img avoids remote-domain config. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={promo.image_url}
        alt={promo.title}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-36 w-full object-cover"
      />
      <div className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <span className="badge badge-brand mb-1">Promo</span>
          <p className="truncate text-sm font-bold">{promo.title}</p>
          {promo.description && (
            <p className="mt-0.5 line-clamp-1 text-xs text-muted">
              {promo.description}
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-lg bg-brand px-3 py-2 text-xs font-bold text-on-brand">
          Lihat
        </span>
      </div>
    </button>
  );
}

function OfficePlaceholder({ office }: { office: OfficeInfo | null }) {
  return (
    <div className="card overflow-hidden p-0">
      <div className="relative flex h-32 items-center justify-center overflow-hidden bg-surface-2">
        <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="relative flex flex-col items-center gap-1.5">
          <span className="flex size-11 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg">
            <MapPin className="size-5" />
          </span>
          <span className="badge badge-neutral">Peta lokasi kantor</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {office?.name ?? "Lokasi kantor belum diatur"}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted">
            {office?.address ?? "Admin dapat mengatur titik presensi di menu Lokasi."}
          </p>
        </div>
        {office?.map_url && (
          <a
            href={office.map_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm shrink-0"
          >
            <MapPin className="size-3.5" /> Maps
          </a>
        )}
      </div>
    </div>
  );
}

export function PromoShowcase({
  promos,
  office,
  heading = "Promo & lokasi",
}: {
  promos: Promo[];
  office: OfficeInfo | null;
  heading?: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const active = openIndex === null ? null : promos[openIndex];

  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenIndex(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);

  useEffect(() => {
    setCopied(false);
  }, [openIndex]);

  async function share() {
    if (!active) return;
    const shareData = {
      title: active.title,
      text: active.description ?? active.title,
      url: active.map_url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(
          `${active.title} — ${active.map_url}`,
        );
        setCopied(true);
      }
    } catch {
      // User cancelled the share sheet; nothing to do.
    }
  }

  if (promos.length === 0) {
    return (
      <section>
        <p className="section-title mb-2">{heading}</p>
        <OfficePlaceholder office={office} />
      </section>
    );
  }

  return (
    <section>
      <p className="section-title mb-2">{heading}</p>
      <div className="space-y-3">
        {promos.map((promo, index) => (
          <Card
            key={promo.id}
            promo={promo}
            onOpen={() => setOpenIndex(index)}
          />
        ))}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpenIndex(null);
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.image_url}
                alt={active.title}
                className="h-44 w-full object-cover"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => setOpenIndex(null)}
                className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-black/55 text-white"
                aria-label="Tutup promo"
              >
                <X className="size-4.5" />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <div>
                <h2 className="text-base font-extrabold">{active.title}</h2>
                {active.description && (
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {active.description}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <a
                  href={active.map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary flex-1"
                >
                  <MapPin className="size-4" /> Buka Maps
                </a>
                <button
                  type="button"
                  onClick={share}
                  className="btn btn-ghost flex-1"
                >
                  <Share2 className="size-4" /> {copied ? "Tersalin" : "Bagikan"}
                </button>
              </div>
              {copied && (
                <p className="text-center text-xs text-success">
                  Tautan promo disalin ke clipboard.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
