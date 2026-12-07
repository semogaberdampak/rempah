import type { Metadata } from "next";
import Link from "next/link";
import { Download, Filter, Timer } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/rbac";
import {
  formatDateID,
  formatMinutes,
  formatTimeID,
  monthBounds,
  todayJakarta,
} from "@/lib/time";
import type {
  AttendanceWithProfile,
  OvertimeRequest,
  Profile,
} from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";

export const metadata: Metadata = { title: "Rekap presensi" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AttendanceRecapPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; user?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireRole(...STAFF_ROLES);

  const today = todayJakarta();
  const monthStart = monthBounds(today.slice(0, 7)).start;
  const from = params.from && DATE_RE.test(params.from) ? params.from : monthStart;
  const to = params.to && DATE_RE.test(params.to) ? params.to : today;
  const userFilter =
    params.user && UUID_RE.test(params.user) ? params.user : "";

  let query = supabase
    .from("attendance")
    .select("*, profiles(full_name, employee_code, department)")
    .gte("work_date", from)
    .lte("work_date", to)
    .order("work_date", { ascending: false })
    .limit(500);

  if (userFilter) query = query.eq("user_id", userFilter);

  const [rowsResult, profilesResult, overtimeResult] = await Promise.all([
    query,
    supabase
      .from("profiles")
      .select("*")
      .eq("is_active", true)
      .order("full_name"),
    supabase
      .from("overtime_requests")
      .select("*")
      .eq("status", "APPROVED")
      .gte("work_date", from)
      .lte("work_date", to),
  ]);

  const rows = (rowsResult.data ?? []) as unknown as AttendanceWithProfile[];
  const employees = (profilesResult.data ?? []) as Profile[];
  const overtimeRows = (overtimeResult.data ?? []) as OvertimeRequest[];

  const overtimeMap = new Map<string, number>();
  for (const item of overtimeRows) {
    const key = `${item.user_id}:${item.work_date}`;
    overtimeMap.set(key, (overtimeMap.get(key) ?? 0) + item.minutes);
  }

  const totalLate = rows.reduce((sum, row) => sum + row.late_minutes, 0);
  const totalOvertime = overtimeRows.reduce((sum, row) => sum + row.minutes, 0);

  const csvQuery = new URLSearchParams({ from, to });
  if (userFilter) csvQuery.set("user", userFilter);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Rekap presensi"
        subtitle={`${rows.length} catatan · ${formatDateID(from, { short: true })} – ${formatDateID(to, { short: true })}`}
      />

      <form method="get" className="card space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="from">
              Dari tanggal
            </label>
            <input
              id="from"
              name="from"
              type="date"
              defaultValue={from}
              max={to}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="to">
              Sampai
            </label>
            <input
              id="to"
              name="to"
              type="date"
              defaultValue={to}
              min={from}
              max={today}
              className="input"
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="user">
            Karyawan
          </label>
          <select
            id="user"
            name="user"
            defaultValue={userFilter}
            className="input"
          >
            <option value="">Semua karyawan</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name} ({employee.employee_code})
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            <Filter className="size-4" /> Terapkan
          </button>
          <Link
            href={`/api/hr/attendance?${csvQuery.toString()}`}
            prefetch={false}
            className="btn btn-ghost flex-1"
          >
            <Download className="size-4" /> CSV
          </Link>
        </div>
      </form>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Catatan" value={`${rows.length}`} />
        <Stat label="Terlambat" value={formatMinutes(totalLate)} />
        <Stat label="Lembur" value={formatMinutes(totalOvertime)} />
      </div>

      {rows.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-sm font-semibold">Tidak ada data</p>
          <p className="mt-1 text-xs text-muted">
            Ubah rentang tanggal atau filter karyawan.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => {
            const overtime =
              overtimeMap.get(`${row.user_id}:${row.work_date}`) ?? 0;
            return (
              <li key={row.id} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[0.8rem] font-bold">
                      {row.profiles?.full_name ?? "Karyawan"}
                    </p>
                    <p className="text-[0.65rem] text-muted">
                      {row.profiles?.employee_code ?? "—"} ·{" "}
                      {formatDateID(row.work_date, { short: true })}
                    </p>
                  </div>
                  {row.late_minutes > 0 ? (
                    <span className="badge badge-warning">
                      Telat {row.late_minutes}m
                    </span>
                  ) : (
                    <span className="badge badge-success">Tepat waktu</span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg bg-surface-2 px-2 py-2 text-center">
                  <Cell label="Masuk" value={formatTimeID(row.clock_in_at)} />
                  <Cell label="Pulang" value={formatTimeID(row.clock_out_at)} />
                  <Cell label="Kerja" value={formatMinutes(row.work_minutes)} />
                  <Cell label="Lembur" value={formatMinutes(overtime)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Alert tone="info">
        <span className="inline-flex items-center gap-1">
          <Timer className="size-3.5" /> Unduhan CSV memuat jam masuk/pulang,
          tanggal, keterlambatan, dan lembur disetujui — siap diolah untuk
          penggajian.
        </span>
      </Alert>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-2.5 text-center">
      <p className="text-[0.6rem] font-bold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="mt-1 text-xs font-extrabold">{value}</p>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.55rem] font-bold uppercase text-muted">{label}</p>
      <p className="text-[0.7rem] font-bold tabular-nums">{value}</p>
    </div>
  );
}
