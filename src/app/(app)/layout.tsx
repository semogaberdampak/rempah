import { LogOut } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/rbac";
import { Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BottomNav } from "@/components/BottomNav";
import { logoutAction } from "@/app/actions/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireAuth();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Wordmark compact />
            <span className="badge badge-brand shrink-0">
              {ROLE_LABEL[profile.role]}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="icon-btn"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="size-4.5" />
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">{children}</main>

      <BottomNav role={profile.role} />
    </div>
  );
}
