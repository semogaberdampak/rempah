import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isStaff } from "@/lib/rbac";
import {
  formatDateID,
  formatTimeID,
  monthBounds,
  todayJakarta,
} from "@/lib/time";
import type {
  AttendanceWithProfile,
  OvertimeRequest,
  Profile,
} from "@/lib/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function csvCell(value: string | number | null | undefined): string {
  const text =
    value === null || value === undefined
      ? ""
      : String(value).replace(/\r?\n/g, " ");
  return `"${text.replace(/"/g, '""')}"`;
}

function csvRows(rows: (string | number | null)[][]): string {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const profile = profileData as Pick<Profile, "role" | "is_active"> | null;
  if (!profile?.is_active || !isStaff(profile.role)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const today = todayJakarta();
  const params = request.nextUrl.searchParams;
  const fromRaw = params.get("from") ?? "";
  const toRaw = params.get("to") ?? "";
  const from = DATE_RE.test(fromRaw)
    ? fromRaw
    : monthBounds(today.slice(0, 7)).start;
  const to = DATE_RE.test(toRaw) ? toRaw : today;
  const userFilter = params.get("user") ?? "";

  const PAGE_SIZE = 1000;

  function attendanceQuery() {
    let query = supabase
      .from("attendance")
      .select("*, profiles(full_name, employee_code, department)")
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date", { ascending: true })
      .order("clock_in_at", { ascending: true })
      .order("id", { ascending: true });

    if (UUID_RE.test(userFilter)) {
      query = query.eq("user_id", userFilter);
    }
    return query;
  }

  // Page through the full range: Supabase caps a single response at 1000 rows.
  const attendance: AttendanceWithProfile[] = [];
  for (let offset = 0; offset < 50_000; offset += PAGE_SIZE) {
    const { data, error } = await attendanceQuery().range(
      offset,
      offset + PAGE_SIZE - 1,
    );
    if (error) {
      return new NextResponse("Gagal menyiapkan data.", { status: 500 });
    }
    const page = (data ?? []) as unknown as AttendanceWithProfile[];
    attendance.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  function overtimeQuery() {
    return supabase
      .from("overtime_requests")
      .select("*")
      .eq("status", "APPROVED")
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date", { ascending: true })
      .order("id", { ascending: true });
  }

  const overtime: OvertimeRequest[] = [];
  for (let offset = 0; offset < 50_000; offset += PAGE_SIZE) {
    const { data, error } = await overtimeQuery().range(
      offset,
      offset + PAGE_SIZE - 1,
    );
    if (error) {
      return new NextResponse("Gagal menyiapkan data.", { status: 500 });
    }
    const page = (data ?? []) as OvertimeRequest[];
    overtime.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  const overtimeMap = new Map<string, number>();
  for (const item of overtime) {
    const key = `${item.user_id}:${item.work_date}`;
    overtimeMap.set(key, (overtimeMap.get(key) ?? 0) + item.minutes);
  }

  const rows: (string | number | null)[][] = [
    [
      "Tanggal",
      "Kode Karyawan",
      "Nama",
      "Departemen",
      "Jam Masuk (WIB)",
      "Jam Pulang (WIB)",
      "Terlambat (menit)",
      "Pulang Cepat (menit)",
      "Durasi Kerja (menit)",
      "Lembur Disetujui (menit)",
      "Jarak Masuk (meter)",
      "Catatan",
    ],
  ];

  for (const row of attendance) {
    rows.push([
      formatDateID(row.work_date, { short: true }),
      row.profiles?.employee_code ?? "",
      row.profiles?.full_name ?? "",
      row.profiles?.department ?? "",
      row.clock_in_at ? formatTimeID(row.clock_in_at) : "",
      row.clock_out_at ? formatTimeID(row.clock_out_at) : "",
      row.late_minutes,
      row.early_leave_minutes,
      row.work_minutes ?? "",
      overtimeMap.get(`${row.user_id}:${row.work_date}`) ?? 0,
      row.clock_in_distance_m != null ? Math.round(row.clock_in_distance_m) : "",
      row.note ?? "",
    ]);
  }

  return new NextResponse(csvRows(rows), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="presensi-${from}-sd-${to}.csv"`,
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
