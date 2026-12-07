import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, HandCoins } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/rbac";
import {
  addMonths,
  currentMonth,
  formatMinutes,
  formatRupiah,
  monthBounds,
  monthLabel,
  parseMonthParam,
} from "@/lib/time";
import { computePayroll, PAYROLL_RULES } from "@/lib/payroll";
import type { Allowance, LeaveRequest, Profile } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Penggajian" };

type AttendanceLite = { user_id: string; late_minutes: number };
type OvertimeLite = { user_id: string; minutes: number };
type LeaveLite = Pick<
  LeaveRequest,
  "user_id" | "type" | "start_date" | "end_date"
>;

function unpaidDaysInMonth(
  leave: LeaveLite,
  monthStart: string,
  monthEnd: string,
): number {
  const start = leave.start_date > monthStart ? leave.start_date : monthStart;
  const end = leave.end_date < monthEnd ? leave.end_date : monthEnd;
  if (end < start) return 0;
  const diff =
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
    86_400_000;
  return Math.round(diff) + 1;
}

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = parseMonthParam(params.month);
  const { start, end } = monthBounds(month);
  const { supabase } = await requireRole(...STAFF_ROLES);

  const [profilesResult, allowancesResult, attendanceResult, overtimeResult, leaveResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("is_active", true)
        .order("full_name"),
      supabase.from("allowances").select("*").eq("is_active", true),
      supabase
        .from("attendance")
        .select("user_id, late_minutes")
        .gte("work_date", start)
        .lte("work_date", end),
      supabase
        .from("overtime_requests")
        .select("user_id, minutes")
        .eq("status", "APPROVED")
        .gte("work_date", start)
        .lte("work_date", end),
      supabase
        .from("leave_requests")
        .select("user_id, type, start_date, end_date")
        .eq("status", "APPROVED")
        .eq("type", "IZIN")
        .lte("start_date", end)
        .gte("end_date", start),
    ]);

  const profiles = (profilesResult.data ?? []) as Profile[];
  const allowances = (allowancesResult.data ?? []) as Allowance[];
  const attendance = (attendanceResult.data ?? []) as AttendanceLite[];
  const overtime = (overtimeResult.data ?? []) as OvertimeLite[];
  const leaves = (leaveResult.data ?? []) as LeaveLite[];

  const payroll = profiles.map((profile) => {
    const attendanceRows = attendance.filter((row) => row.user_id === profile.id);
    const overtimeMinutes = overtime
      .filter((row) => row.user_id === profile.id)
      .reduce((sum, row) => sum + row.minutes, 0);
    const unpaidLeaveDays = leaves
      .filter((row) => row.user_id === profile.id)
      .reduce((sum, row) => sum + unpaidDaysInMonth(row, start, end), 0);

    return computePayroll(profile, allowances, {
      attendanceDays: attendanceRows.length,
      lateMinutes: attendanceRows.reduce(
        (sum, row) => sum + row.late_minutes,
        0,
      ),
      overtimeMinutes,
      unpaidLeaveDays,
    });
  });

  const totalNet = payroll.reduce((sum, row) => sum + row.net, 0);
  const isCurrent = month >= currentMonth();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Penggajian"
        subtitle="Kalkulasi presensi, lembur, dan tunjangan"
      />

      <div className="card flex items-center justify-between gap-2 p-2">
        <Link
          href={`/payroll?month=${addMonths(month, -1)}`}
          className="icon-btn"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="size-4.5" />
        </Link>
        <div className="text-center">
          <p className="text-sm font-extrabold">{monthLabel(month)}</p>
          <p className="text-[0.65rem] text-muted">
            Estimasi take home pay
          </p>
        </div>
        {isCurrent ? (
          <span className="icon-btn cursor-not-allowed opacity-35" aria-hidden>
            <ChevronRight className="size-4.5" />
          </span>
        ) : (
          <Link
            href={`/payroll?month=${addMonths(month, 1)}`}
            className="icon-btn"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="size-4.5" />
          </Link>
        )}
      </div>

      <div className="card bg-brand text-on-brand p-4">
        <p className="text-[0.65rem] font-bold uppercase tracking-wide opacity-85">
          Total estimasi gaji bersih
        </p>
        <p className="mt-1 text-2xl font-extrabold tabular-nums">
          {formatRupiah(totalNet)}
        </p>
        <p className="mt-1 text-[0.65rem] opacity-80">
          {payroll.length} karyawan aktif · {allowances.length} tunjangan aktif
        </p>
      </div>

      <section className="card p-3">
        <p className="text-xs font-bold">Formula yang dipakai</p>
        <p className="mt-1 text-[0.7rem] leading-relaxed text-muted">
          Gaji pokok + tunjangan (nominal / % gaji) + lembur (menit ÷ 60 × gaji
          pokok ÷ {PAYROLL_RULES.overtimeHourlyDivisor}) − telat (menit ×{" "}
          {formatRupiah(PAYROLL_RULES.latePenaltyPerMinute)}) − izin tidak
          dibayar (hari × gaji pokok ÷ {PAYROLL_RULES.unpaidLeaveDivisor}).
          Cuti dan sakit tetap dibayar.
        </p>
        <Link
          href="/tunjangan"
          className="mt-2 inline-flex items-center gap-1 text-[0.7rem] font-bold text-brand-strong"
        >
          <HandCoins className="size-3.5" /> Kelola tunjangan
        </Link>
      </section>

      {payroll.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          Belum ada karyawan aktif.
        </div>
      ) : (
        <ul className="space-y-2">
          {payroll.map((row) => (
            <li key={row.profile.id} className="card overflow-hidden">
              <details>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-[0.8rem] font-bold">
                      {row.profile.full_name}
                    </p>
                    <p className="text-[0.65rem] text-muted">
                      {row.profile.employee_code} · {row.attendanceDays} hari
                      hadir
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold tabular-nums">
                      {formatRupiah(row.net)}
                    </p>
                    <p className="text-[0.6rem] text-muted">Lihat rincian</p>
                  </div>
                </summary>
                <div className="space-y-1 border-t border-line px-3 py-2.5 text-xs">
                  <Line label="Gaji pokok" value={row.baseSalary} />
                  {row.allowanceLines.map((line) => (
                    <Line
                      key={line.name}
                      label={`Tunjangan ${line.name}${line.kind === "PERCENT" ? " (%)" : ""}`}
                      value={line.value}
                    />
                  ))}
                  <Line
                    label={`Lembur (${formatMinutes(row.overtimeMinutes)})`}
                    value={row.overtimePay}
                    positive
                  />
                  <Line
                    label={`Potongan telat (${row.lateMinutes} mnt)`}
                    value={-row.latePenalty}
                  />
                  <Line
                    label={`Potongan izin (${row.unpaidLeaveDays} hari)`}
                    value={-row.unpaidLeaveDeduction}
                  />
                  <div className="mt-1 flex items-center justify-between border-t border-line pt-2 text-[0.8rem] font-extrabold">
                    <span>Take home pay</span>
                    <span className="tabular-nums">{formatRupiah(row.net)}</span>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-[0.65rem] leading-relaxed text-muted">
        Angka bersifat estimasi dari data presensi, lembur, dan cuti yang
        tersimpan. Sesuaikan komponen tunjangan serta aturan di
        <code className="mx-1 rounded bg-surface-2 px-1">src/lib/payroll.ts</code>
        bila kebijakan perusahaan berubah.
      </p>
    </div>
  );
}

function Line({
  label,
  value,
  positive = false,
}: {
  label: string;
  value: number;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted">{label}</span>
      <span
        className={`shrink-0 font-semibold tabular-nums ${
          value < 0 ? "text-danger" : positive ? "text-success" : "text-ink"
        }`}
      >
        {value < 0 ? "−" : ""}
        {formatRupiah(Math.abs(value))}
      </span>
    </div>
  );
}
