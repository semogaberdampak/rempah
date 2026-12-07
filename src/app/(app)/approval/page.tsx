import type { Metadata } from "next";
import { CalendarDays, Check, Timer, X } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/rbac";
import { reviewLeaveAction, reviewOvertimeAction } from "@/app/actions/staff";
import {
  formatDateID,
  formatMinutes,
  formatTimeID,
} from "@/lib/time";
import type { LeaveWithProfile, OvertimeWithProfile } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = { title: "Persetujuan" };

const LEAVE_LABEL = { CUTI: "Cuti", IZIN: "Izin", SAKIT: "Sakit" } as const;

export default async function ApprovalPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireRole(...STAFF_ROLES);

  const [overtimeResult, leaveResult] = await Promise.all([
    supabase
      .from("overtime_requests")
      .select("*, profiles(full_name, employee_code)")
      .eq("status", "PENDING")
      .order("work_date", { ascending: true })
      .limit(50),
    supabase
      .from("leave_requests")
      .select("*, profiles(full_name, employee_code)")
      .eq("status", "PENDING")
      .order("start_date", { ascending: true })
      .limit(50),
  ]);

  const overtime = (overtimeResult.data ??
    []) as unknown as OvertimeWithProfile[];
  const leaves = (leaveResult.data ?? []) as unknown as LeaveWithProfile[];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Persetujuan"
        subtitle={`${overtime.length + leaves.length} pengajuan menunggu`}
      />

      {params.ok && <Alert tone="success">{params.ok.slice(0, 200)}</Alert>}
      {params.error && <Alert tone="error">{params.error.slice(0, 200)}</Alert>}

      <section>
        <div className="mb-2 flex items-center gap-1.5">
          <Timer className="size-4 text-brand-strong" />
          <p className="section-title">Lembur ({overtime.length})</p>
        </div>

        {overtime.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            Tidak ada pengajuan lembur.
          </div>
        ) : (
          <ul className="space-y-2">
            {overtime.map((row) => (
              <li key={row.id} className="card space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[0.8rem] font-bold">
                      {row.profiles?.full_name ?? "Karyawan"}
                    </p>
                    <p className="text-[0.65rem] text-muted">
                      {formatDateID(row.work_date, { short: true })} ·{" "}
                      {formatTimeID(row.start_at)}–{formatTimeID(row.end_at)} ·{" "}
                      {formatMinutes(row.minutes)}
                    </p>
                  </div>
                </div>
                <p className="rounded-lg bg-surface-2 px-2 py-1.5 text-xs text-muted">
                  {row.reason}
                </p>
                <div className="flex gap-2">
                  <DecisionForm
                    action={reviewOvertimeAction}
                    id={row.id}
                    status="APPROVED"
                  />
                  <DecisionForm
                    action={reviewOvertimeAction}
                    id={row.id}
                    status="REJECTED"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center gap-1.5">
          <CalendarDays className="size-4 text-brand-strong" />
          <p className="section-title">Cuti & izin ({leaves.length})</p>
        </div>

        {leaves.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            Tidak ada pengajuan cuti atau izin.
          </div>
        ) : (
          <ul className="space-y-2">
            {leaves.map((row) => (
              <li key={row.id} className="card space-y-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-[0.8rem] font-bold">
                    {row.profiles?.full_name ?? "Karyawan"}
                  </p>
                  <p className="text-[0.65rem] text-muted">
                    {LEAVE_LABEL[row.type]} · {row.days} hari ·{" "}
                    {formatDateID(row.start_date, { short: true })} –{" "}
                    {formatDateID(row.end_date, { short: true })}
                  </p>
                </div>
                <p className="rounded-lg bg-surface-2 px-2 py-1.5 text-xs text-muted">
                  {row.reason}
                </p>
                <div className="flex gap-2">
                  <DecisionForm
                    action={reviewLeaveAction}
                    id={row.id}
                    status="APPROVED"
                  />
                  <DecisionForm
                    action={reviewLeaveAction}
                    id={row.id}
                    status="REJECTED"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Alert tone="info">
        Persetujuan langsung tersimpan dan tercatat di audit log. Lembur
        disetujui dihitung pada halaman penggajian.
      </Alert>
    </div>
  );
}

function DecisionForm({
  action,
  id,
  status,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  status: "APPROVED" | "REJECTED";
}) {
  const approve = status === "APPROVED";
  return (
    <form action={action} className="flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton
        className={`btn btn-sm w-full ${approve ? "btn-primary" : "btn-danger"}`}
        pendingText="Memproses…"
      >
        {approve ? (
          <>
            <Check className="size-3.5" /> Setujui
          </>
        ) : (
          <>
            <X className="size-3.5" /> Tolak
          </>
        )}
      </SubmitButton>
    </form>
  );
}
