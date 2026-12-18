'use client';

import { useState, type FormEvent } from 'react';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('email not confirmed')) {
          setErrorMsg(
            'Email akun belum dikonfirmasi. Buka Supabase Dashboard -> Authentication -> Users, klik user Anda, lalu aktifkan konfirmasi email (Auto Confirm User).'
          );
        } else if (msg.includes('invalid api key') || msg.includes('apikey')) {
          setErrorMsg(
            `Kunci API Supabase tidak valid (${error.message}). Pastikan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local sudah benar lalu restart server (npm run dev).`
          );
        } else if (msg.includes('invalid login credentials')) {
          setErrorMsg(
            'Email atau kata sandi salah (Invalid login credentials). Pastikan user sudah dibuat di Supabase Authentication -> Users.'
          );
        } else {
          setErrorMsg(`Gagal masuk: ${error.message}`);
        }
        return;
      }

      window.location.assign('/');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menghubungi layanan autentikasi.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[85dvh] flex-col justify-center">
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              Jadwal Belajar Fleksibel
            </h1>
            <p className="text-xs text-slate-400">
              Persiapan UTBK-SNBT 2027 • Koding • Lomba • Olahraga
            </p>
          </div>
        </div>

        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>
            Aplikasi ini hanya untuk satu akun pribadi. Pendaftaran umum
            dimatikan dan sesi Anda akan tetap tersimpan setelah aplikasi
            ditutup.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-slate-300"
            >
              Email Akun
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-slate-300"
            >
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Sedang masuk...' : 'Masuk ke Jadwal'}
          </button>
        </form>
      </div>
    </main>
  );
}
