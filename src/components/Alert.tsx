import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const tones = {
  success: {
    className: "bg-success-soft text-success",
    Icon: CheckCircle2,
  },
  error: {
    className: "bg-danger-soft text-danger",
    Icon: AlertCircle,
  },
  info: {
    className: "bg-brand-soft text-brand-strong",
    Icon: Info,
  },
} as const;

export function Alert({
  tone = "info",
  children,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
}) {
  const { className, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${className}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <p className="leading-relaxed">{children}</p>
    </div>
  );
}
