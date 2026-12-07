"use client";

import { useActionState } from "react";
import { Loader2, Send } from "lucide-react";
import { submitOvertimeAction } from "@/app/actions/attendance";
import type { FormState } from "@/lib/form";
import { Alert } from "@/components/Alert";

export function OvertimeForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    submitOvertimeAction,
    {},
  );

  return (
    <form action={action} className="card space-y-3 p-4">
      <div>
        <h2 className="text-sm font-extrabold">Ajukan lembur</h2>
        <p className="mt-0.5 text-xs text-muted">
          Lembur yang disetujui HRD otomatis dihitung dalam penggajian.
        </p>
      </div>

      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <div>
        <label className="label" htmlFor="work_date">
          Tanggal
        </label>
        <input
          id="work_date"
          name="work_date"
          type="date"
          required
          max={today}
          defaultValue={today}
          className="input"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="start_time">
            Mulai
          </label>
          <input
            id="start_time"
            name="start_time"
            type="time"
            required
            defaultValue="17:00"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="end_time">
            Selesai
          </label>
          <input
            id="end_time"
            name="end_time"
            type="time"
            required
            defaultValue="19:00"
            className="input"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="reason">
          Alasan / pekerjaan
        </label>
        <textarea
          id="reason"
          name="reason"
          required
          minLength={3}
          maxLength={500}
          rows={3}
          placeholder="Contoh: persiapan stok akhir pekan"
          className="input resize-none"
        />
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
        {pending ? "Mengirim…" : "Kirim pengajuan"}
      </button>
    </form>
  );
}
