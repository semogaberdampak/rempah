"use client";

import { useActionState } from "react";
import { Loader2, Send } from "lucide-react";
import { submitLeaveAction } from "@/app/actions/attendance";
import type { FormState } from "@/lib/form";
import { Alert } from "@/components/Alert";

export function LeaveForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    submitLeaveAction,
    {},
  );

  return (
    <form action={action} className="card space-y-3 p-4">
      <div>
        <h2 className="text-sm font-extrabold">Ajukan cuti / izin</h2>
        <p className="mt-0.5 text-xs text-muted">
          Cuti dan sakit tetap dibayar. Izin tidak dibayar (potong gaji sesuai
          hari).
        </p>
      </div>

      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <div>
        <label className="label" htmlFor="type">
          Jenis
        </label>
        <select id="type" name="type" className="input" defaultValue="CUTI">
          <option value="CUTI">Cuti</option>
          <option value="IZIN">Izin (tidak dibayar)</option>
          <option value="SAKIT">Sakit</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="start_date">
            Mulai
          </label>
          <input
            id="start_date"
            name="start_date"
            type="date"
            required
            defaultValue={today}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="end_date">
            Selesai
          </label>
          <input
            id="end_date"
            name="end_date"
            type="date"
            required
            defaultValue={today}
            className="input"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="reason">
          Alasan
        </label>
        <textarea
          id="reason"
          name="reason"
          required
          minLength={3}
          maxLength={500}
          rows={3}
          placeholder="Contoh: keperluan keluarga"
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
