import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { OWNER_ROLES } from "@/lib/rbac";
import { PageHeader } from "@/components/PageHeader";
import { PromoForm } from "../PromoForm";

export const metadata: Metadata = { title: "Promo baru" };

export default async function NewPromoPage() {
  await requireRole(...OWNER_ROLES);

  return (
    <div className="space-y-4">
      <PageHeader title="Promo baru" backHref="/promo" />
      <PromoForm />
    </div>
  );
}
