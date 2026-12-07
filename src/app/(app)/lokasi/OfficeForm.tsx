"use client";

import { useState } from "react";
import { Crosshair, Loader2, MapPin, Save } from "lucide-react";
import { saveOfficeAction } from "@/app/actions/staff";
import type { Office } from "@/lib/types";
import { Alert } from "@/components/Alert";

export function OfficeForm({ office }: { office: Office }) {
  const [lat, setLat] = useState(String(office.lat));
  const [lng, setLng] = useState(String(office.lng));
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  function useCurrentLocation() {
    setLocationMessage(null);
    if (!("geolocation" in navigator)) {
      setLocationMessage("Perangkat tidak mendukung GPS.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude.toFixed(7));
        setLng(position.coords.longitude.toFixed(7));
        setLocationMessage(
          `Koordinat terisi. Akurasi GPS ±${Math.round(position.coords.accuracy)} m — simpan untuk menerapkan.`,
        );
        setLocating(false);
      },
      (error) => {
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini."
            : "Gagal membaca lokasi. Coba lagi di area terbuka.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }

  const mapLink = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <form action={saveOfficeAction} className="space-y-3">
      <input type="hidden" name="id" value={office.id} />

      <div className="card space-y-3 p-4">
        <div>
          <label className="label" htmlFor="name">
            Nama lokasi
          </label>
          <input
            id="name"
            name="name"
            required
            maxLength={120}
            defaultValue={office.name}
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="address">
            Alamat
          </label>
          <textarea
            id="address"
            name="address"
            rows={2}
            maxLength={300}
            defaultValue={office.address ?? ""}
            className="input resize-none"
          />
        </div>

        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className="btn btn-ghost w-full"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Crosshair className="size-4" />
          )}
          {locating ? "Membaca GPS…" : "Gunakan lokasi saya"}
        </button>

        {locationMessage && <Alert tone="info">{locationMessage}</Alert>}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="lat">
              Latitude
            </label>
            <input
              id="lat"
              name="lat"
              type="number"
              step="any"
              min={-90}
              max={90}
              required
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="lng">
              Longitude
            </label>
            <input
              id="lng"
              name="lng"
              type="number"
              step="any"
              min={-180}
              max={180}
              required
              value={lng}
              onChange={(event) => setLng(event.target.value)}
              className="input"
            />
          </div>
        </div>

        <a
          href={mapLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[0.7rem] font-bold text-brand-strong"
        >
          <MapPin className="size-3.5" /> Cek titik di Google Maps
        </a>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="radius_m">
              Radius presensi (m)
            </label>
            <input
              id="radius_m"
              name="radius_m"
              type="number"
              min={20}
              max={2000}
              step={5}
              required
              defaultValue={office.radius_m}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="max_accuracy_m">
              Akurasi GPS maks (m)
            </label>
            <input
              id="max_accuracy_m"
              name="max_accuracy_m"
              type="number"
              min={10}
              max={500}
              step={5}
              required
              defaultValue={office.max_accuracy_m}
              className="input"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label" htmlFor="work_start">
              Jam masuk
            </label>
            <input
              id="work_start"
              name="work_start"
              type="time"
              required
              defaultValue={office.work_start.slice(0, 5)}
              className="input px-2"
            />
          </div>
          <div>
            <label className="label" htmlFor="work_end">
              Jam pulang
            </label>
            <input
              id="work_end"
              name="work_end"
              type="time"
              required
              defaultValue={office.work_end.slice(0, 5)}
              className="input px-2"
            />
          </div>
          <div>
            <label className="label" htmlFor="late_grace_minutes">
              Toleransi
            </label>
            <input
              id="late_grace_minutes"
              name="late_grace_minutes"
              type="number"
              min={0}
              max={120}
              required
              defaultValue={office.late_grace_minutes}
              className="input px-2"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="map_url">
            Link peta (untuk placeholder promo)
          </label>
          <input
            id="map_url"
            name="map_url"
            type="url"
            defaultValue={office.map_url ?? ""}
            placeholder="https://maps.app.goo.gl/…"
            className="input"
          />
          <p className="mt-1 text-[0.65rem] text-muted">
            Dipakai sebagai peta default di halaman login bila tidak ada promo
            aktif.
          </p>
        </div>
      </div>

      <button type="submit" className="btn btn-primary w-full">
        <Save className="size-4" /> Simpan pengaturan lokasi
      </button>
    </form>
  );
}
