import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  HandCoins,
  History,
  MapPinned,
  Megaphone,
  Timer,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { isOwnerOrAdmin, isStaff } from "@/lib/rbac";
import { currentMonth, formatDateID, monthBounds, todayJakarta } from "@/lib/time";
import type { Attendance, Office, Promo } from "@/lib/types";
import { ClockCard } from "@/components/ClockCard";
import { PromoShowcase } from "@/components/PromoShowcase";
import { Alert } from "@/components/Alert";

export const metadata: Metadata = { title: "Beranda" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const { denied } = await searchParams;
  const { supabase, profile } = await requireAuth();

  const today = todayJakarta();
  const month = currentMonth();
  const { start, end } = monthBounds(month);

  const [officeResult, todayResult, monthResult, overtimeResult, promoResult] =
    await Promise.all([
      supabase
        .from("offices")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("attendance")
        .select("*")
        .eq("user_id", profile.id)
        .eq("work_date", today)
        .maybeSingle(),
      supabase
        .from("attendance")
        .select("work_date, late_minutes, clock_in_at")
        .eq("user_id", profile.id)
        .gte("work_date", start)
        .lte("work_date", end),
      supabase
        .from("overtime_requests")
        .select("minutes")
        .eq("user_id", profile.id)
        .eq("status", "APPROVED")
        .gte("work_date", start)
        .lte("work_date", end),
      supabase
        .from("promos")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const office = (officeResult.data ?? null) as Office | null;
  const todayAttendance = (todayResult.data ?? null) as Attendance | null;
  const monthRows = (monthResult.data ?? []) as Pick<
    Attendance,
    "work_date" | "late_minutes" | "clock_in_at"
  >[];
  const overtimeMinutes = (
    (overtimeResult.data ?? []) as { minutes: number }[]
  ).reduce((sum, row) => sum + row.minutes, 0);

  const nowIso = new Date().toISOString();
  const promos = ((promoResult.data ?? []) as Promo[])
    .filter(
      (promo) =>
        promo.is_active &&
        (!promo.starts_at || promo.starts_at <= nowIso) &&
        (!promo.ends_at || promo.ends_at >= nowIso),
    )
    .slice(0, 3);

  const lateMinutes = monthRows.reduce((sum, row) => sum + row.late_minutes, 0);

  let pendingApprovals = 0;
  if (isStaff(profile.role)) {
    const [ot, leave] = await Promise.all([
      supabase
        .from("overtime_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "PENDING"),
      supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "PENDING"),
    ]);
    pendingApprovals = (ot.count ?? 0) + (leave.count ?? 0);
  }

  const firstName = profile.full_name.split(" ")[0];

  const actions = [
    {
      href: "/riwayat",
      label: "Riwayat presensi",
      description: "Jam masuk & pulang",
      Icon: History,
    },
    {
      href: "/lembur",
      label: "Lembur",
      description: "Ajukan & pantau",
      Icon: Timer,
    },
    {
      href: "/cuti",
      label: "Cuti / izin",
      description: "Ajukan tanggal",
      Icon: CalendarDays,
    },
    ...(isStaff(profile.role)
      ? [
          {
            href: "/absensi",
            label: "Rekap HRD",
            description: "Data & unduh CSV",
            Icon: Users,
          },
          {
            href: "/approval",
            label: "Persetujuan",
            description: pendingApprovals
              ? `${pendingApprovals} menunggu`
              : "Lembur & cuti",
            Icon: ClipboardCheck,
          },
          {
            href: "/payroll",
            label: "Penggajian",
            description: "Kalkulasi gaji",
            Icon: Wallet,
          },
          {
            href: "/tunjangan",
            label: "Tunjangan",
            description: "Kelola komponen",
            Icon: HandCoins,
          },
        ]
      : []),
    ...(isOwnerOrAdmin(profile.role)
      ? [
          {
            href: "/promo",
            label: "Promo",
            description: "Halaman login",
            Icon: Megaphone,
          },
        ]
      : []),
    ...(profile.role === "ADMIN"
      ? [
          {
            href: "/pengguna",
            label: "Pengguna",
            description: "Akun & role",
            Icon: UserCog,
          },
          {
            href: "/lokasi",
            label: "Lokasi kantor",
            description: "Geofence & jam",
            Icon: MapPinned,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold text-muted">
          {formatDateID(new Date(), { weekday: true })}
        </p>
        <h1 className="mt-0.5 text-xl font-extrabold tracking-tight">
          Halo, {firstName}
        </h1>
      </div>

      {denied && (
        <Alert tone="error">
          Halaman tersebut khusus untuk role dengan izin lebih tinggi.
        </Alert>
      )}

      <ClockCard
        attendance={
          todayAttendance
            ? {
                clock_in_at: todayAttendance.clock_in_at,
                clock_out_at: todayAttendance.clock_out_at,
                late_minutes: todayAttendance.late_minutes,
                work_minutes: todayAttendance.work_minutes,
              }
            : null
        }
        office={
          office
            ? {
                name: office.name,
                radius_m: office.radius_m,
                max_accuracy_m: office.max_accuracy_m,
                work_start: office.work_start,
                work_end: office.work_end,
              }
            : null
        }
      />

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Hadir bulan ini"
          value={`${monthRows.length}`}
          unit="hari"
        />
        <Stat label="Terlambat" value={`${lateMinutes}`} unit="menit" />
        <Stat label="Lembur" value={`${overtimeMinutes}`} unit="menit" />
      </div>

      <PromoShowcase
        promos={promos}
        office={
          office
            ? {
                name: office.name,
                address: office.address,
                map_url: office.map_url,
              }
            : null
        }
        heading="Promo & lokasi"
      />

      <section>
        <p className="section-title mb-2">Menu</p>
        <div className="grid grid-cols-2 gap-2">
          {actions.map(({ href, label, description, Icon }) => (
            <Link
              key={href}
              href={href}
              className="card flex items-center gap-2.5 p-3 transition-colors hover:bg-surface-2"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
                <Icon className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8rem] font-bold">
                  {label}
                </span>
                <span className="block truncate text-[0.65rem] text-muted">
                  {description}
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-muted" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="card p-3">
      <p className="text-[0.6rem] font-bold uppercase leading-tight tracking-wide text-muted">
        {label}
      </p>
      <p className="mt-1.5 text-xl font-extrabold leading-none tabular-nums">
        {value}
        <span className="ml-0.5 text-[0.65rem] font-semibold text-muted">
          {unit}
        </span>
      </p>
    </div>
  );
}
