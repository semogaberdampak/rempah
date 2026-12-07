export function LogoMark({ className = "size-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="BanyuBiru"
    >
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path
        d="M18 40c0-8.6 6.8-15.5 15.2-15.5 2.4 0 4.7.6 6.8 1.7L46 22l-2.6 6.4c1.2 2.1 1.9 4.6 1.9 7.2C45.3 44.2 38.6 51 30.2 51c-4.9 0-9.3-2.3-12.2-6V40z"
        fill="#6e9b2f"
      />
      <circle cx="35" cy="31.5" r="2.4" fill="#ffffff" />
      <path
        d="M22 45c3.1 3.2 7.3 4.7 11.4 3.8"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity=".85"
      />
    </svg>
  );
}

export function Wordmark({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark className={compact ? "size-9" : "size-11"} />
      <div className="leading-none">
        <p className="text-[1.05rem] font-extrabold tracking-tight text-ink">
          BanyuBiru
        </p>
        {!compact && (
          <p className="mt-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-muted">
            Ayam Garing Rempah
          </p>
        )}
      </div>
    </div>
  );
}
