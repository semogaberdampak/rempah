"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, History, House, Timer, Users } from "lucide-react";
import type { Role } from "@/lib/types";
import { isStaff } from "@/lib/rbac";

export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();

  const items = [
    { href: "/dashboard", label: "Beranda", Icon: House },
    { href: "/riwayat", label: "Riwayat", Icon: History },
    { href: "/lembur", label: "Lembur", Icon: Timer },
    { href: "/cuti", label: "Cuti", Icon: CalendarDays },
    ...(isStaff(role)
      ? [{ href: "/absensi", label: "HR", Icon: Users }]
      : []),
  ];

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur">
      <ul className="mx-auto flex w-full max-w-2xl items-stretch justify-around px-1 pt-1">
        {items.map(({ href, label, Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.65rem] font-semibold transition-colors ${
                  active ? "text-brand-strong" : "text-muted hover:text-ink"
                }`}
              >
                <span
                  className={`flex size-8 items-center justify-center rounded-lg ${
                    active ? "bg-brand-soft" : ""
                  }`}
                >
                  <Icon className="size-4.5" strokeWidth={active ? 2.4 : 2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
