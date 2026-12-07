import type { RequestStatus } from "@/lib/types";

const MAP = {
  PENDING: { label: "Menunggu", className: "badge-warning" },
  APPROVED: { label: "Disetujui", className: "badge-success" },
  REJECTED: { label: "Ditolak", className: "badge-danger" },
} as const;

export function StatusBadge({ status }: { status: RequestStatus }) {
  const item = MAP[status];
  return <span className={`badge ${item.className}`}>{item.label}</span>;
}
