import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth";
import { formatDateID, todayJakarta } from "@/lib/time";
import type { LeaveRequest } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { LeaveForm } from "./LeaveForm";

export const metadata: Metadata = { title: "Cuti & izin" };

const TYPE_LABEL = {
  CUTI: "Cuti",
  IZIN: "Izin",
  SAKIT: "Sakit",
} as const;

export default async function LeavePage() {
  const { supabase, profile } = await requireAuth();

  const { data } = await supabase
    .from("leave_requests")
    .select("*")
    .eq("user_id", profile.id)
    .order("start_date", { ascending: false })
    .limit(40);

  const rows = (data ?? []) as LeaveRequest[];

  return (
    <div className="space-y-4">
      <PageHeader title="Cuti & izin" subtitle="Ajukan dan pantau persetujuan" />

      <LeaveForm today={todayJakarta()} />

      <section>
        <p className="section-title mb-2">Riwayat pengajuan</p>
        {rows.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            Belum ada pengajuan cuti atau izin.
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.id} className="card p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.8rem] font-bold">
                    {TYPE_LABEL[row.type]} · {row.days} hari
                  </p>
                  <StatusBadge status={row.status} />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {formatDateID(row.start_date, { short: true })} –{" "}
                  {formatDateID(row.end_date, { short: true })}
                </p>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted">
                  {row.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
