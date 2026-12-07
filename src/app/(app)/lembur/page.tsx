import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth";
import {
  formatDateID,
  formatMinutes,
  formatTimeID,
  todayJakarta,
} from "@/lib/time";
import type { OvertimeRequest } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { OvertimeForm } from "./OvertimeForm";

export const metadata: Metadata = { title: "Lembur" };

export default async function OvertimePage() {
  const { supabase, profile } = await requireAuth();

  const { data } = await supabase
    .from("overtime_requests")
    .select("*")
    .eq("user_id", profile.id)
    .order("work_date", { ascending: false })
    .limit(40);

  const rows = (data ?? []) as OvertimeRequest[];
  const approvedMinutes = rows
    .filter((row) => row.status === "APPROVED")
    .reduce((sum, row) => sum + row.minutes, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lembur / jam lebih"
        subtitle={`Total disetujui: ${formatMinutes(approvedMinutes)}`}
      />

      <OvertimeForm today={todayJakarta()} />

      <section>
        <p className="section-title mb-2">Riwayat pengajuan</p>
        {rows.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            Belum ada pengajuan lembur.
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.id} className="card p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.8rem] font-bold">
                    {formatDateID(row.work_date, { weekday: true, short: true })}
                  </p>
                  <StatusBadge status={row.status} />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {formatTimeID(row.start_at)} – {formatTimeID(row.end_at)} ·{" "}
                  <span className="font-semibold text-ink">
                    {formatMinutes(row.minutes)}
                  </span>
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
