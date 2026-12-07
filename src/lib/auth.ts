import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/**
 * Verifies the Supabase session and loads the caller's profile.
 * Cached per request so multiple components can ask for it.
 */
export const getAuth = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const profile = data as Profile | null;
  if (!profile || !profile.is_active) return null;

  return { supabase, user, profile };
});

export async function requireAuth() {
  const auth = await getAuth();
  if (!auth) redirect("/login?expired=1");
  return auth;
}

export async function requireRole(...roles: Role[]) {
  const auth = await requireAuth();
  if (!roles.includes(auth.profile.role)) redirect("/dashboard?denied=1");
  return auth;
}
