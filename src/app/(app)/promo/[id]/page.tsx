import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { OWNER_ROLES } from "@/lib/rbac";
import type { Promo } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { PromoForm } from "../PromoForm";

export const metadata: Metadata = { title: "Edit promo" };

export default async function EditPromoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { supabase } = await requireRole(...OWNER_ROLES);
  const { data } = await supabase
    .from("promos")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  return (
    <div className="space-y-4">
      <PageHeader title="Edit promo" backHref="/promo" />
      <PromoForm promo={data as Promo} />
    </div>
  );
}
