"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, LogIn, LogOut, MapPin } from "lucide-react";
import {
  clockInAction,
  clockOutAction,
  type GeoResult,
} from "@/app/actions/attendance";
import { formatMinutes, formatTimeID } from "@/lib/time";
import { Alert } from "@/components/Alert";

type TodayAttendance = {
  clock_in_at: string | null;
  clock_out_at: string | null;
  late_minutes: number;
  work_minutes: number | null;
} | null;

type OfficeInfo = {
  name: string;
  radius_m: number;
  max_accuracy_m: number;
  work_start: string;
  work_end: string;
};

function clockLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function dateLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

function positionErrorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser.";
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return "Lokasi tidak tersedia. Aktifkan GPS lalu coba lagi.";
  }
  return "Gagal membaca lokasi (waktu habis). Coba di area terbuka.";
}

async function getPosition(): Promise<GeolocationPosition> {
  if (!("geolocation" in navigator)) {
    throw new Error("Perangkat ini tidak mendukung GPS.");
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) => reject(new Error(positionErrorMessage(error))),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}

export function ClockCard({
  attendance,
  office,
}: {
  attendance: TodayAttendance;
  office: OfficeInfo | null;
}) {
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [pendingKind, setPendingKind] = useState<"in" | "out" | null>(null);
  const [result, setResult] = useState<GeoResult | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const clockedIn = Boolean(attendance?.clock_in_at);
  const clockedOut = Boolean(attendance?.clock_out_at);

  const status = !clockedIn
    ? { label: "Belum presensi", dot: "bg-accent" }
    : clockedOut
      ? { label: "Presensi lengkap", dot: "bg-white" }
      : { label: "Sedang bekerja", dot: "bg-white" };

  async function handleClock(kind: "in" | "out") {
    if (pendingKind) return;
    setResult(null);
    setPendingKind(kind);
    try {
      const position = await getPosition();
      const payload = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };
      const response =
        kind === "in"
          ? await clockInAction(payload)
          : await clockOutAction(payload);
      setResult(response);
      if (response.success) router.refresh();
    } catch (error) {
      setResult({
        error:
          error instanceof Error
            ? error.message
            : "Gagal memproses presensi. Coba lagi.",
      });
    } finally {
      setPendingKind(null);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="relative overflow-hidden bg-brand p-4 text-on-brand">
        <div className="absolute -right-8 -top-10 size-32 rounded-full bg-white/10" />
        <div className="absolute -bottom-14 right-12 size-24 rounded-full bg-white/10" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wide">
              <span className={`size-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            {attendance && attendance.late_minutes > 0 && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-bold text-on-accent">
                Telat {formatMinutes(attendance.late_minutes)}
              </span>
            )}
          </div>

          <p className="mt-3 text-[2.6rem] font-extrabold leading-none tracking-tight tabular-nums">
            {now ? clockLabel(now) : "--:--:--"}
          </p>
          <p className="mt-1 text-xs font-medium opacity-85">
            {now ? dateLabel(now) : "Waktu Indonesia Barat"} ·{" "}
            {office?.name ?? "Lokasi belum diatur"}
          </p>
        </div>
      </div>

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
              Masuk
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums">
              {formatTimeID(attendance?.clock_in_at)}
            </p>
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
              Pulang
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums">
              {formatTimeID(attendance?.clock_out_at)}
            </p>
          </div>
        </div>

        {attendance?.work_minutes != null && (
          <p className="text-center text-xs text-muted">
            Durasi kerja tercatat:{" "}
            <span className="font-bold text-ink">
              {formatMinutes(attendance.work_minutes)}
            </span>
          </p>
        )}

        {result?.error && <Alert tone="error">{result.error}</Alert>}
        {result?.success && <Alert tone="success">{result.success}</Alert>}

        {!clockedIn && (
          <button
            type="button"
            onClick={() => handleClock("in")}
            disabled={pendingKind !== null}
            className="btn btn-primary w-full"
          >
            {pendingKind === "in" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogIn className="size-4" />
            )}
            {pendingKind === "in" ? "Memeriksa lokasi…" : "Presensi Masuk"}
          </button>
        )}

        {clockedIn && !clockedOut && (
          <button
            type="button"
            onClick={() => handleClock("out")}
            disabled={pendingKind !== null}
            className="btn btn-accent w-full"
          >
            {pendingKind === "out" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
            {pendingKind === "out" ? "Memeriksa lokasi…" : "Presensi Pulang"}
          </button>
        )}

        {clockedIn && clockedOut && (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-success-soft px-3 py-3 text-sm font-semibold text-success">
            <CheckCircle2 className="size-4" />
            Presensi hari ini sudah lengkap.
          </div>
        )}

        <p className="flex items-start gap-1.5 text-[0.68rem] leading-relaxed text-muted">
          <MapPin className="mt-0.5 size-3.5 shrink-0" />
          Presensi divalidasi di server: wajib berada dalam radius{" "}
          {office?.radius_m ?? "-"} m dari kantor dengan akurasi GPS minimal{" "}
          {office?.max_accuracy_m ?? "-"} m. Jam kerja{" "}
          {office?.work_start?.slice(0, 5) ?? "08:00"}–
          {office?.work_end?.slice(0, 5) ?? "17:00"} WIB.
        </p>
      </div>
    </div>
  );
}
