import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isAllowedOwnerEmail } from './owner';
import { normalizeSupabaseUrl } from './url';

export { isAllowedOwnerEmail } from './owner';

/**
 * Membuat Supabase client untuk Server Components, Server Actions, dan Route Handlers.
 */
export async function createClient() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!rawUrl || !anonKey) {
    throw new Error(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env.local'
    );
  }

  const url = normalizeSupabaseUrl(rawUrl);
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Diabaikan ketika dipanggil dari Server Component yang read-only
        }
      },
    },
  });
}

