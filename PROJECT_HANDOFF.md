# Project handoff

## Tujuan dan aturan

Sumber kebutuhan utama adalah `Prompt_Antigravity.md`. Pengguna sudah meminta implementasi diteruskan sampai selesai tanpa jeda menunggu kata "lanjut". Gunakan Bahasa Indonesia untuk panduan pengguna, jangan pernah meminta atau menampilkan secret, dan jangan mengklaim akses Supabase/live sudah diuji tanpa bukti. Ikuti `AGENTS.md` dan baca dokumentasi Next.js 16 yang terpasang sebelum perubahan Next.

## Kondisi implementasi saat ini

- Login Supabase, pemilik tunggal, RLS, seed data, jadwal, pengaturan mode, dan checklist harian sudah ada.
- Rescheduler sudah tersambung ke UI Hari Ini (Mau main, Hari Capek, tunda, tukar, pindah) dan proposal diterapkan setelah disetujui.
- Halaman materi mingguan dan halaman kuis dengan jawaban tersimpan, timer, penilaian, buku kesalahan, impor JSON/CSV, Gemini server-side, dan fallback bank soal sudah ada.
- Halaman `/progres` mencakup streak dan satu nyawa cadangan per minggu, toleransi susulan sampai pukul 12.00 WIB, rekap kuis, topik lemah, daftar ulang backlog, countdown target, nilai tryout, lomba, ekspor JSON, dan timer fokus 25/5.
- Skor kuis <70% memasukkan topik salah ke daftar ulang. Pengulangan jawaban benar memakai interval 1, 3, lalu 7 hari.
- PWA memiliki manifest, ikon, service worker, halaman fallback offline yang membaca cache jadwal/checklist, dan antrean sinkronisasi lokal.
- Web Push menyimpan langganan per perangkat, menyediakan tes push dan tunda 10 menit, serta route cron yang mencegah duplikasi melalui unique key di `notification_logs`.
- Migration 002 memberi privilege tabel kepada role `authenticated` (RLS tetap aktif). Migration 003 menjadwalkan Supabase Cron setiap menit setelah secret ada di Vault.
- `.env.example` dan `README.md` menjelaskan variabel dan setup; secret tidak disimpan di source.

## Verifikasi lokal terakhir

Setelah implementasi terakhir:

- `npx tsc --noEmit` — berhasil.
- `npm test` — 7 file, 21 tes lulus.
- `npm run build` — berhasil.
- Smoke test server produksi lokal: login, manifest, service worker, offline shell, dan ikon PNG merespons HTTP 200; browser mengonfirmasi service worker aktif dan offline shell berada di cache.

Simulasi `setOffline(true)` pada navigasi Playwright tidak selesai dengan fallback dan tetap perlu diuji di browser/perangkat fisik. Jangan mengklaim sinkronisasi offline benar-benar tervalidasi end-to-end.

`npm run lint` gagal karena script lama menjalankan `next lint`, yang dihapus di Next.js 16. Migrasi ke ESLint CLI belum dilakukan karena `eslint-config-next@16.5.3` memiliki peer dependency TypeScript `<6.1`, sedangkan proyek memakai TypeScript 7; jangan memaksa instalasi dependency yang konflik.

## Belum terverifikasi / perlu tindakan pengguna

- Pengguna melaporkan halaman Supabase kini terbuka, tetapi akses database dari aplikasi belum dibuktikan. Jika belum dijalankan, jalankan `supabase/migrations/002_authenticated_table_grants.sql` di Supabase SQL Editor.
- Pastikan `ALLOWED_USER_EMAIL` di environment lokal/hosting adalah email pemilik. Owner guard sengaja menolak semua akun jika nilainya kosong atau placeholder.
- Matikan sign-up umum dan pastikan akun pemilik terkonfirmasi di Supabase Dashboard.
- Untuk push, masukkan VAPID, `CRON_SECRET`, dan `SUPABASE_SERVICE_ROLE_KEY` ke environment server. Simpan `app_base_url` dan `cron_secret` di Supabase Vault lalu jalankan `003_push_cron.sql`.
- Tes login, seed, CRUD Supabase, push, snooze, cron run, offline sync, dan PWA pada perangkat milik pengguna. Browser push tidak dapat dibuktikan di lingkungan build.
- Belum ada deployment live. Pemilik harus menghubungkan repo ke hosting, mengisi environment variables langsung di dashboard, menjalankan migration yang dibutuhkan, dan menguji URL HTTPS live.

Jangan baca, tampilkan, atau salin `.env.local`. Jangan mengirim kode/secret ke layanan eksternal. Untuk langkah akun, pandu pengguna secara aman tanpa meminta secret melalui chat.
