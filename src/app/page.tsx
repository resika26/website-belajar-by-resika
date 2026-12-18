import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureUserSeeded } from '@/lib/seed-runner';
import { ensureBlocksForDate } from '@/lib/schedule';
import { getJakartaDateString } from '@/lib/timezone';
import { TodayDashboard } from '@/components/today/TodayDashboard';
import { BottomNav } from '@/components/nav/BottomNav';
import type { UserSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const hasEnv =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!hasEnv) {
    return (
      <main className="space-y-4 pt-6">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
          <h1 className="text-lg font-bold text-amber-200">
            Konfigurasi Supabase Belum Diisi
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Deployment tidak otomatis membaca{' '}
            <code className="text-amber-300">.env.local</code> dari komputer Anda.
            Di Vercel, buka <strong>Project Settings → Environment Variables</strong>{' '}
            dan tambahkan{' '}
            <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_URL</code> serta{' '}
            <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            untuk environment yang digunakan, lalu deploy ulang. Isi juga{' '}
            <code className="text-amber-300">ALLOWED_USER_EMAIL</code> dengan email
            akun pemilik. Untuk pengembangan lokal, salin{' '}
            <code className="text-amber-300">.env.example</code> menjadi{' '}
            <code className="text-amber-300">.env.local</code>.
          </p>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  if (!isAllowedOwnerEmail(user.email)) {
    return (
      <main className="space-y-4 pt-8">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5">
          <div className="flex items-center gap-2 text-rose-300">
            <ShieldAlert className="h-5 w-5" />
            <h1 className="text-lg font-bold">Akses Ditolak</h1>
          </div>
          <p className="mt-2 text-sm text-slate-300">
            Akun ini bukan pemilik sah aplikasi tunggal ini.
          </p>
          <form action="/api/auth/logout" method="post" className="mt-4">
            <button
              type="submit"
              className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Keluar
            </button>
          </form>
        </div>
      </main>
    );
  }

  try {
    await ensureUserSeeded(supabase, user.id);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Gagal inisialisasi database';
    return (
      <main className="space-y-4 pt-8">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5">
          <div className="flex items-center gap-2 text-rose-300">
            <ShieldAlert className="h-5 w-5" />
            <h1 className="text-lg font-bold">Database Belum Siap</h1>
          </div>
          <p className="mt-2 text-sm text-slate-300">
            Login berhasil sebagai <strong>{user.email}</strong>, tetapi proses
            inisialisasi tabel gagal. Pastikan isi file{' '}
            <code className="text-amber-300">
              supabase/migrations/001_initial_schema.sql
            </code>{' '}
            sudah dijalankan di Supabase SQL Editor.
          </p>
          <p className="mt-2 rounded-lg bg-slate-950/70 p-2.5 text-xs text-rose-200">
            Detail: {detail}
          </p>
          <form action="/api/auth/logout" method="post" className="mt-4">
            <button
              type="submit"
              className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white"
            >
              Keluar
            </button>
          </form>
        </div>
      </main>
    );
  }

  const todayWib = getJakartaDateString();
  const { data: settings } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!settings) {
    redirect('/login');
  }

  const blocks = await ensureBlocksForDate(
    supabase,
    user.id,
    todayWib,
    settings as UserSettings
  );

  return (
    <>
      <TodayDashboard
        userEmail={user.email ?? ''}
        todayWib={todayWib}
        initialSettings={settings as UserSettings}
        initialBlocks={blocks}
      />
      <BottomNav />
    </>
  );
}
