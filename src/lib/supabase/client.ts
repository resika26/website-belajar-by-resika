import { createBrowserClient } from '@supabase/ssr';
import { normalizeSupabaseUrl } from './url';

/**
 * Membuat Supabase client untuk komponen browser (Client Components).
 */
export function createClient() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!rawUrl || !anonKey) {
    throw new Error(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env.local'
    );
  }

  const url = normalizeSupabaseUrl(rawUrl);
  return createBrowserClient(url, anonKey);
}
