import "server-only";

/**
 * Environment access. We intentionally use Supabase's NEW key system:
 *   - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  (sb_publishable_...)
 *   - SUPABASE_SECRET_KEY                   (sb_secret_...)
 * Legacy anon/service_role JWT keys are not supported and are being retired
 * by Supabase in 2027.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Environment variable ${name} belum diisi. Salin .env.example menjadi .env.local.`,
    );
  }
  return value;
}

export function supabaseUrl(): string {
  return required("NEXT_PUBLIC_SUPABASE_URL");
}

export function supabasePublishableKey(): string {
  return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}

export function supabaseSecretKey(): string {
  return required("SUPABASE_SECRET_KEY");
}
