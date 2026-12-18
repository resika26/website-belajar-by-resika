# Jadwal Belajar Fleksibel — UTBK-SNBT 2027

Aplikasi web pribadi untuk membantu siswa menyusun jadwal belajar UTBK-SNBT, menjaga kebiasaan belajar yang fleksibel, berlatih dengan kuis, dan melihat perkembangan dari waktu ke waktu.

> **Status saat ini:** fitur-fitur utama sudah tersedia di codebase dan build lokal berhasil. Aplikasi belum terbukti terhubung ke Supabase milik pengguna, belum diuji menyeluruh pada perangkat nyata, dan belum di-deploy ke URL publik. Lihat [Yang masih perlu dilakukan](#yang-masih-perlu-dilakukan) sebelum mengandalkan aplikasi untuk penggunaan sehari-hari.

## Kegunaan website

Aplikasi ini dirancang untuk membantu ketika:

- Jadwal belajar sering berubah dan rencana yang terlalu kaku sulit diikuti.
- Kegiatan terlewat dan perlu dipindahkan tanpa membuat jadwal makin menumpuk.
- Siswa ingin mengukur pemahaman, bukan hanya mencatat lama belajar.
- Materi mingguan, target, nilai tryout, dan kegiatan lomba perlu disimpan di satu tempat.

Aplikasi menampilkan antarmuka berbahasa Indonesia, dirancang untuk layar ponsel, menggunakan zona waktu Asia/Jakarta, dan ditujukan untuk **satu akun pribadi**.

## Fitur yang sudah tersedia

| Bagian | Fitur |
| --- | --- |
| **Hari Ini** (`/`) | Jadwal hari ini, kegiatan sekarang dan berikutnya, hitung mundur, checklist, serta status kegiatan. |
| **Penyesuaian jadwal** | Tunda atau lewati kegiatan, ubah jam, tukar atau pindahkan kegiatan, pilih **Mau main sekarang** dengan durasi tertentu, dan gunakan **Hari capek**. Usulan penjadwalan ulang ditampilkan sebelum diterapkan. |
| **Jadwal** (`/jadwal`) | Lihat jadwal mingguan dan mengelola template kegiatan berdasarkan mode, hari, waktu, judul, dan kategori. |
| **Mode belajar** | Mode Libur, Sekolah, dan Ujian Sekolah; mode dapat dipilih atau diatur berganti berdasarkan rentang tanggal. |
| **Materi** (`/materi`) | Kurikulum 17 minggu, tujuan dan ringkasan topik, checklist penyelesaian, serta tautan sumber yang dapat diisi sendiri. |
| **Kuis** (`/kuis`) | Kuis bertimer, penyimpanan progres sesi, penilaian dan pembahasan setelah pengiriman, penandaan soal bermasalah, impor soal JSON/CSV, serta fallback bank soal jika Gemini tidak tersedia. |
| **Buku kesalahan** | Kesalahan kuis dapat diulang dengan jadwal tinjau bertahap. Skor kuis di bawah 70% memasukkan topik yang perlu diulang ke daftar ulang. |
| **Progres** (`/progres`) | Streak, rekap penyelesaian mingguan, skor kuis per subtes, topik lemah, daftar ulang, hitung mundur target, catatan nilai tryout, dan pencatatan lomba. |
| **Timer fokus** | Timer fokus dan istirahat 25/5 menit. |
| **Ekspor data** | Unduh data belajar dalam format JSON; kredensial langganan notifikasi tidak disertakan. |
| **PWA dan offline** | Manifest, ikon, service worker, serta halaman offline. Setelah jadwal hari ini tersimpan di perangkat, checklist tertentu dapat diubah offline dan antreannya dicoba disinkronkan saat kembali online. |
| **Notifikasi Web Push** | Dukungan langganan per perangkat, notifikasi pengingat, tes notifikasi, dan aksi tunda 10 menit—setelah konfigurasi server selesai. |

Soal yang dibuat dengan AI adalah **soal latihan, bukan soal resmi UTBK**. Periksa kembali isi dan pembahasannya.

## Alur penggunaan website

1. **Masuk ke akun pribadi.** Akun dibuat dan dikonfirmasi melalui Supabase. Email yang diizinkan ditentukan oleh konfigurasi pemilik aplikasi; pendaftaran umum sebaiknya dimatikan.
2. **Lihat Hari Ini.** Periksa blok kegiatan, kegiatan berikutnya, dan status checklist. Tandai kegiatan yang sudah dikerjakan atau pilih tindakan yang sesuai jika rencana berubah.
3. **Sesuaikan jadwal bila perlu.** Gunakan opsi seperti tunda, tukar, pindah hari, atau **Mau main sekarang**. Untuk usulan yang memerlukan penataan ulang, tinjau lalu setujui sebelum perubahan diterapkan. **Hari capek** menyediakan rencana minimum.
4. **Pelajari materi minggu berjalan.** Buka Materi, pilih minggu, pelajari topik, tandai progres, dan tambahkan tautan sumber pilihan sendiri.
5. **Kerjakan kuis dan tinjau hasil.** Kuis menggunakan materi yang tersedia, kesalahan lama, atau bank soal cadangan. Setelah dikirim, hasil dan pembahasan dapat digunakan untuk menentukan topik yang perlu diulang.
6. **Pantau progres.** Di halaman Progres, tinjau streak dan rekap, catat hasil tryout atau status lomba, gunakan timer fokus, dan ekspor data jika diperlukan.
7. **Atur aplikasi.** Di Pengaturan, sesuaikan mode dan rentang tanggal. Jika dukungan server dan browser sudah siap, aktifkan PWA/notifikasi dari bagian Aplikasi & Notifikasi.

### Alur saat tidak ada koneksi

- Halaman offline menggunakan data jadwal hari ini yang sebelumnya tersimpan pada browser/perangkat.
- Di halaman tersebut, checklist dapat ditandai selesai atau dilewati. Perubahan disimpan lokal dan antrean sinkronisasi dicoba saat koneksi kembali.
- Jadwal harus pernah dibuka online agar cache datanya tersedia. Fitur lain—misalnya mengubah template jadwal, membuat kuis, atau memindahkan kegiatan—tidak dijanjikan tersedia offline.
- Cache shell offline sudah diperiksa secara lokal, tetapi alur navigasi offline dan sinkronisasi menyeluruh belum terverifikasi end-to-end.

## Kelebihan

- **Fleksibel:** menyediakan tindakan untuk menyesuaikan jadwal, bukan hanya daftar kegiatan yang kaku.
- **Berorientasi pemahaman:** kuis, pembahasan, buku kesalahan, dan daftar ulang membantu mengarahkan belajar berikutnya.
- **Progres terpusat:** jadwal, materi, tryout, lomba, streak, dan ekspor tersedia dalam satu aplikasi.
- **Penyimpanan persisten:** data utama dirancang tersimpan di Supabase, bukan hanya di memori halaman.
- **AI bukan satu-satunya jalur:** kuis tetap memiliki fallback bank soal dan impor manual bila Gemini tidak dikonfigurasi atau tidak tersedia.
- **Privasi satu pengguna:** aplikasi dirancang untuk satu akun, dengan autentikasi dan kebijakan akses data Supabase.
- **Ramah ponsel:** antarmuka mobile-first dan dukungan PWA memberi pengalaman seperti aplikasi web yang dapat dipasang.

## Yang masih perlu dilakukan

### Sebelum digunakan sehari-hari

- **Hubungkan dan uji Supabase nyata.** Jalankan migration yang diperlukan, pastikan akun pemilik terkonfirmasi, `ALLOWED_USER_EMAIL` benar, pendaftaran umum dimatikan, dan akses data/RLS benar-benar berfungsi.
- **Deploy aplikasi.** Belum ada URL produksi yang diverifikasi. Environment variables harus diatur langsung di dashboard hosting; jangan mengirim nilainya melalui chat atau memasukkannya ke repository.
- **Uji alur pengguna end-to-end.** Login, pembuatan data awal, simpan/edit jadwal, kuis dan fallback, ekspor JSON, serta persistensi setelah aplikasi ditutup perlu dites terhadap Supabase yang sebenarnya.
- **Uji offline di perangkat/browser nyata.** Pastikan cache berisi jadwal terbaru, checklist dapat dicentang saat offline, dan perubahan tersinkron setelah online.
- **Uji notifikasi di perangkat nyata.** Siapkan VAPID, secret cron, Supabase Vault, dan Supabase Cron; lalu uji kirim, tunda, serta pencegahan notifikasi ganda. Notifikasi browser bukan alarm dan dapat terlambat atau tidak didukung.
- **Lengkapi materi dan tautan sumber.** Tautan sumber materi sengaja dapat diisi pengguna; periksa konten serta kualitas soal sebelum menjadikannya bahan belajar.

### Batasan teknis yang diketahui

- Aplikasi saat ini ditujukan untuk **satu pengguna**, bukan layanan multi-pengguna.
- Offline dibatasi pada shell dan checklist jadwal hari ini; operasi lain membutuhkan koneksi.
- Integrasi Supabase, Web Push/Cron, dan deployment belum tervalidasi pada akun/hosting produksi.
- `npm run lint` saat ini masih menjalankan `next lint`, yang tidak tersedia pada versi Next.js 16 yang digunakan. Type-check, tes, dan build adalah pemeriksaan yang berhasil dijalankan; perintah lint perlu dimigrasikan.

## Teknologi

- Next.js 16 App Router, React, TypeScript, dan Tailwind CSS.
- Supabase Auth dan PostgreSQL dengan Row Level Security (RLS).
- Gemini API opsional untuk pembuatan soal dari server.
- Web Push, Supabase Cron, manifest PWA, dan service worker.
- Vitest untuk unit test.

## Menjalankan secara lokal

### Prasyarat

- Node.js 20.9 atau lebih baru.
- Proyek Supabase untuk autentikasi dan database.

### Langkah

1. Salin `.env.example` menjadi `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Isi konfigurasi wajib di `.env.local`:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `ALLOWED_USER_EMAIL` — email akun pemilik yang diizinkan.

   Jangan menaruh service-role key atau secret server di variabel `NEXT_PUBLIC_*`. Jangan commit `.env.local`.

3. Di Supabase Dashboard, buat akun pemilik lewat **Authentication → Users**, konfirmasi akun, lalu matikan sign-up umum.
4. Jalankan SQL migration berikut secara berurutan di **Supabase SQL Editor**:

   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_authenticated_table_grants.sql`

   Jika migration 001 sebelumnya sudah dijalankan, jalankan migration 002 saja untuk memberikan hak akses tabel kepada role `authenticated`. RLS tetap membatasi akses baris.

5. Pasang dependency dan mulai server pengembangan:

   ```powershell
   npm install
   npm run dev
   ```

6. Buka `http://localhost:3000`.

## Gemini (opsional)

Untuk pembuatan soal berbantuan AI, isi `GEMINI_API_KEY` di `.env.local`. Kunci digunakan oleh route server dan tidak boleh dikirim ke browser. Jika Gemini tidak dikonfigurasi atau gagal, kuis dapat menggunakan bank soal tersimpan atau soal yang diimpor manual.

## Web Push dan PWA (opsional)

Notifikasi memerlukan situs HTTPS (localhost diperbolehkan untuk pengembangan), browser yang mendukung Web Push, izin pengguna, dan konfigurasi server.

1. Buat pasangan VAPID secara lokal:

   ```powershell
   npx web-push generate-vapid-keys
   ```

2. Simpan public key pada `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan private key pada `VAPID_PRIVATE_KEY`. Isi `VAPID_SUBJECT` dengan alamat kontak `mailto:...`. Jangan commit atau bagikan private key.
3. Buat nilai acak untuk `CRON_SECRET` secara lokal:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

4. Atur environment server yang diperlukan: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`, dan `SUPABASE_SERVICE_ROLE_KEY`. `SUPABASE_SERVICE_ROLE_KEY` hanya untuk server dan tidak boleh berawalan `NEXT_PUBLIC_`.
5. Setelah deploy, simpan `app_base_url` (URL HTTPS aplikasi tanpa garis miring di akhir) dan `cron_secret` (nilai yang sama dengan `CRON_SECRET`) di **Supabase → Database → Vault**.
6. Jalankan `supabase/migrations/003_push_cron.sql` setelah kedua secret tersedia. Migration ini menjadwalkan route `/api/push/dispatch` setiap menit. Jika dijalankan sebelum secret Vault dibuat, simpan secret terlebih dahulu lalu jalankan ulang migration.
7. Di aplikasi, buka **Pengaturan → Aplikasi & Notifikasi**, aktifkan notifikasi, lalu gunakan **Kirim tes**.

Supabase Cron digunakan karena pengiriman dijadwalkan setiap menit; cron Vercel paket Hobby berjalan terlalu jarang untuk kebutuhan ini. Notifikasi tetap dapat terlambat dan bergantung pada koneksi serta dukungan browser. Pada iPhone/iPad, pasang aplikasi ke Layar Utama terlebih dahulu sebelum meminta izin Web Push.

## Deployment

Belum ada deployment live yang diverifikasi. Untuk men-deploy:

1. Siapkan proyek Supabase, akun pemilik, dan migration yang belum diterapkan.
2. Hubungkan repository ke hosting yang mendukung aplikasi Next.js.
3. Isi environment variables langsung melalui dashboard hosting, bukan di repository.
4. Environment wajib: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_USER_EMAIL`.
5. Untuk Gemini, tambahkan `GEMINI_API_KEY` bila diperlukan. Untuk Web Push, ikuti seluruh langkah konfigurasi di atas.
6. Deploy, buka URL HTTPS, lalu uji login, penyimpanan data, kuis, ekspor, PWA, dan notifikasi pada perangkat yang akan digunakan.

Jangan pernah menempelkan password, API key, atau secret ke chat. Jika meminta bantuan terkait error, bagikan pesan error yang sudah disensor.

## Pemeriksaan lokal

```powershell
npx tsc --noEmit
npm test
npm run build
```

Pada pemeriksaan terakhir, type-check dan build berhasil serta **21 tes pada 7 file** lulus. Hasil ini tidak menggantikan pengujian Supabase, push, sinkronisasi offline, atau deployment live.
