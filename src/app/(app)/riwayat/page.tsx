import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import {
  addMonths,
  currentMonth,
  formatDateID,
  formatMinutes,
  formatTimeID,
  monthBounds,
  monthLabel,
  parseMonthParam,
} from "@/lib/time";
import type { Attendance } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Riwayat presensi" };

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = parseMonthParam(params.month);
  const { start, end } = monthBounds(month);
  const { supabase, profile } = await requireAuth();

  const { data } = await supabase
    .from("attendance")
    .select("*")
    .eq("user_id", profile.id)
    .gte("work_date", start)
    .lte("work_date", end)
    .order("work_date", { ascending: false });

  const rows = (data ?? []) as Attendance[];
  const totalMinutes = rows.reduce((sum, row) => sum + (row.work_minutes ?? 0), 0);
  const totalLate = rows.reduce((sum, row) => sum + row.late_minutes, 0);
  const isCurrent = month >= currentMonth();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Riwayat presensi"
        subtitle="Jam masuk, pulang, dan durasi kerja"
      />

      <div className="card flex items-center justify-between gap-2 p-2">
        <Link
          href={`/riwayat?month=${addMonths(month, -1)}`}
          className="icon-btn"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="size-4.5" />
        </Link>
        <div className="text-center">
          <p className="text-sm font-extrabold">{monthLabel(month)}</p>
          <p className="text-[0.65rem] text-muted">Waktu Indonesia Barat</p>
        </div>
        {isCurrent ? (
          <span className="icon-btn cursor-not-allowed opacity-35" aria-hidden>
            <ChevronRight className="size-4.5" />
          </span>
        ) : (
          <Link
            href={`/riwayat?month=${addMonths(month, 1)}`}
            className="icon-btn"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="size-4.5" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Summary label="Hadir" value={`${rows.length} hari`} />
        <Summary label="Durasi kerja" value={formatMinutes(totalMinutes)} />
        <Summary
          label="Terlambat"
          value={totalLate > 0 ? formatMinutes(totalLate) : "0 mnt"}
        />
      </div>

      {rows.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-sm font-semibold">Belum ada presensi</p>
          <p className="mt-1 text-xs text-muted">
            Data akan muncul setelah presensi masuk tercatat.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[0.8rem] font-bold">
                  {formatDateID(row.work_date, {
                    weekday: true,
                    short: true,
                  })}
                </p>
                {row.late_minutes > 0 ? (
                  <span className="badge badge-warning">
                    Telat {formatMinutes(row.late_minutes)}
                  </span>
                ) : (
                  <span className="badge badge-success">Tepat waktu</span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-2 text-center">
                <div>
                  <p className="text-[0.6rem] font-bold uppercase text-muted">
                    Masuk
                  </p>
                  <p className="text-sm font-bold tabular-nums">
                    {formatTimeID(row.clock_in_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[0.6rem] font-bold uppercase text-muted">
                    Pulang
                  </p>
                  <p className="text-sm font-bold tabular-nums">
                    {formatTimeID(row.clock_out_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[0.6rem] font-bold uppercase text-muted">
                    Durasi
                  </p>
                  <p className="text-sm font-bold tabular-nums">
                    {formatMinutes(row.work_minutes)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-2.5 text-center">
      <p className="text-[0.6rem] font-bold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="mt-1 text-xs font-extrabold">{value}</p>
    </div>
  );
}
