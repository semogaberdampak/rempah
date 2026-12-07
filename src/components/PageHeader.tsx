import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  backHref = "/dashboard",
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <Link href={backHref} className="icon-btn mt-0.5 shrink-0" aria-label="Kembali">
        <ArrowLeft className="size-4.5" />
      </Link>
      <div className="min-w-0">
        <h1 className="truncate text-lg font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
    </div>
  );
}
