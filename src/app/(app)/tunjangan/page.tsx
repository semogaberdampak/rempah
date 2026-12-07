import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/rbac";
import {
  deleteAllowanceAction,
  saveAllowanceAction,
} from "@/app/actions/staff";
import { formatRupiah } from "@/lib/time";
import type { Allowance } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = { title: "Tunjangan" };

export default async function AllowancePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireRole(...STAFF_ROLES);

  const { data } = await supabase
    .from("allowances")
    .select("*")
    .order("created_at", { ascending: true });

  const allowances = (data ?? []) as Allowance[];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tunjangan"
        subtitle="Komponen gaji di luar pokok"
      />

      {params.ok && <Alert tone="success">{params.ok.slice(0, 200)}</Alert>}
      {params.error && <Alert tone="error">{params.error.slice(0, 200)}</Alert>}

      <Alert tone="info">
        Placeholder awal: atur nama, jenis, dan nominal tunjangan. Nilai ini
        dipakai otomatis pada kalkulasi penggajian seluruh karyawan aktif.
      </Alert>

      <form action={saveAllowanceAction} className="card space-y-3 p-4">
        <div className="flex items-center gap-1.5">
          <Plus className="size-4 text-brand-strong" />
          <h2 className="text-sm font-extrabold">Tambah tunjangan</h2>
        </div>

        <div>
          <label className="label" htmlFor="name">
            Nama
          </label>
          <input
            id="name"
            name="name"
            required
            maxLength={80}
            placeholder="Contoh: Tunjangan makan"
            className="input"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="kind">
              Jenis
            </label>
            <select id="kind" name="kind" className="input" defaultValue="FIXED">
              <option value="FIXED">Nominal (Rp)</option>
              <option value="PERCENT">Persen gaji (%)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="amount">
              Nilai
            </label>
            <input
              id="amount"
              name="amount"
              type="number"
              min={0}
              step="any"
              required
              placeholder="500000"
              className="input"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="description">
            Keterangan (opsional)
          </label>
          <input
            id="description"
            name="description"
            maxLength={200}
            className="input"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked
            className="size-4 accent-[var(--brand)]"
          />
          Aktifkan di penggajian
        </label>

        <SubmitButton className="btn btn-primary w-full">
          <Plus className="size-4" /> Simpan tunjangan
        </SubmitButton>
      </form>

      <section>
        <p className="section-title mb-2">Daftar tunjangan</p>
        {allowances.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            Belum ada tunjangan. Tambahkan komponen pertama di atas.
          </div>
        ) : (
          <ul className="space-y-2">
            {allowances.map((allowance) => (
              <li key={allowance.id} className="card overflow-hidden">
                <details>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-[0.8rem] font-bold">
                        {allowance.name}
                      </p>
                      <p className="text-[0.65rem] text-muted">
                        {allowance.kind === "FIXED"
                          ? formatRupiah(allowance.amount)
                          : `${Number(allowance.amount)}% gaji pokok`}
                        {allowance.description
                          ? ` · ${allowance.description}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`badge ${
                        allowance.is_active
                          ? "badge-success"
                          : "badge-neutral"
                      }`}
                    >
                      {allowance.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </summary>

                  <div className="space-y-3 border-t border-line p-3">
                    <form
                      action={saveAllowanceAction}
                      className="space-y-3"
                    >
                      <input type="hidden" name="id" value={allowance.id} />
                      <div>
                        <label className="label">Nama</label>
                        <input
                          name="name"
                          required
                          maxLength={80}
                          defaultValue={allowance.name}
                          className="input"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="label">Jenis</label>
                          <select
                            name="kind"
                            defaultValue={allowance.kind}
                            className="input"
                          >
                            <option value="FIXED">Nominal (Rp)</option>
                            <option value="PERCENT">Persen gaji (%)</option>
                          </select>
                        </div>
                        <div>
                          <label className="label">Nilai</label>
                          <input
                            name="amount"
                            type="number"
                            min={0}
                            step="any"
                            required
                            defaultValue={Number(allowance.amount)}
                            className="input"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="label">Keterangan</label>
                        <input
                          name="description"
                          maxLength={200}
                          defaultValue={allowance.description ?? ""}
                          className="input"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                        <input
                          type="checkbox"
                          name="is_active"
                          defaultChecked={allowance.is_active}
                          className="size-4 accent-[var(--brand)]"
                        />
                        Aktif
                      </label>
                      <div className="flex gap-2">
                        <SubmitButton className="btn btn-primary flex-1">
                          Simpan perubahan
                        </SubmitButton>
                      </div>
                    </form>

                    <form action={deleteAllowanceAction}>
                      <input type="hidden" name="id" value={allowance.id} />
                      <SubmitButton
                        className="btn btn-danger w-full"
                        pendingText="Menghapus…"
                        confirmText={`Hapus tunjangan "${allowance.name}"?`}
                      >
                        <Trash2 className="size-4" /> Hapus
                      </SubmitButton>
                    </form>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
