/**
 * Menormalkan URL Supabase agar hanya memakai origin (https://<ref>.supabase.co),
 * misalnya jika pengguna tidak sengaja menempelkan URL berakhiran /rest/v1/.
 */
export function normalizeSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = new URL(trimmed);
  return parsed.origin;
}
