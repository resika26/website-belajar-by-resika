# PROMPT: Web Jadwal Belajar Fleksibel

Kamu adalah developer full-stack senior. Bangun aplikasi web lengkap berikut. Kerjakan SEMUA fitur, tetapi bertahap sesuai urutan di bagian "Tahapan". Setelah tiap tahap, jalankan, uji, perbaiki error, lalu BERHENTI: laporkan hasilnya, cara saya mengetesnya, dan tunggu saya menulis "lanjut". Jangan membuat fitur palsu atau tombol yang tidak berfungsi.

## Masalah nyata yang diselesaikan
Aplikasi untuk satu siswa RPL yang menyiapkan UTBK-SNBT 2027, koding, lomba, dan olahraga:
- Waktu main tidak menentu, sehingga jadwal kaku cepat gagal.
- Sekali bolos, semangat langsung hilang.
- Merasa sudah belajar, padahal belum tentu paham.
- Tidak tahu harus belajar apa minggu ini.

## Teknologi
Next.js (App Router), TypeScript, Tailwind, Supabase (Auth, PostgreSQL, RLS, cron), Web Push, PWA. UI bahasa Indonesia, mobile-first, mode gelap. Zona waktu Asia/Jakarta. Hanya satu pengguna: matikan pendaftaran umum. Semua kunci API disimpan di server (.env), sertakan .env.example.

## Cara kerja
- Sebelum menulis kode, tampilkan rencana singkat: struktur folder, skema tabel, dan daftar halaman. Tunggu persetujuan saya.
- Saya masih belajar: jelaskan langkah setup (Supabase, akun satu pengguna, Gemini API key, VAPID key, deploy) satu per satu. Jangan minta saya menempel kunci rahasia ke chat.
- Jika ada yang ambigu, pilih solusi paling sederhana dan catat di README. Pakai layanan paket gratis; beri tahu jika ada batasnya.

## Jadwal awal (semua bisa diedit)
Mode LIBUR, Senin–Jumat:
- 08.30–09.30 UTBK materi utama
- 10.00–10.45 UTBK materi kedua
- 13.30–15.00 koding / lomba
- 16.00–17.00 olahraga
- 19.30–20.00 kuis pemahaman
- 22.00 tidur
Sabtu: 08.30 tryout mini dan pembahasan, sisanya bebas. Minggu: libur, hanya rencana minggu depan 15 menit.

Mode SEKOLAH, Senin–Jumat: 16.30–17.00 olahraga (3x seminggu), 19.00–19.45 UTBK, 20.00–20.15 kuis, koding 30 menit (2x seminggu).

Mode UJIAN SEKOLAH: hanya 20 menit UTBK dan 10 menit kuis.

Waktu di luar blok adalah waktu bebas/main. Jangan beri notifikasi di waktu bebas.

## Fitur "Saya tidak bisa" (paling penting)
Tiap kegiatan punya tombol: Tunda, Ganti jam, Tukar dengan kegiatan lain, Pindah ke hari lain, Lewati.
- Tombol "Mau main sekarang": pilih durasi (30/60/120 menit/sisa hari), lalu aplikasi mengusulkan jadwal pengganti. Pengguna harus menyetujui sebelum diterapkan.
- Aturan pindah: cari slot kosong hari ini, lalu 7 hari ke depan. Maksimal tambahan 60 menit per hari, tidak lewat 21.30, tidak mengisi hari Minggu.
- Prioritas: UTBK > kuis > olahraga > koding. Jika tidak muat, koding dipangkas dulu. Jangan menumpuk utang lebih dari 7 hari; materi yang tersisa masuk daftar ulang akhir pekan.
- Perubahan hanya berlaku untuk tanggal itu, kecuali pengguna memilih "setiap minggu".
- Tombol "Hari capek": versi minimum, 20 menit UTBK dan 10 menit gerak.

## Materi 17 minggu (mulai 21 Desember 2026, bisa diedit)
1 tryout awal | 2 aljabar, persen, EYD | 3 logika deduktif, kosakata Inggris | 4 deret, pola, ide pokok | 5 fungsi, persamaan, main idea | 6 geometri, data sains | 7 statistika, teks sosial-humaniora | 8 peluang, inference Inggris | 9 soal cerita, makna kata | 10 penalaran induktif, sebab-akibat | 11 ulang 2 subtes terlemah | 12 tryout penuh | 13 tryout dan perbaikan | 14 manajemen waktu | 15 tryout | 16 rangkuman dan buku kesalahan | 17 latihan ringan.

Subtes: Penalaran Umum, Pengetahuan & Pemahaman Umum, Pemahaman Bacaan & Menulis, Pengetahuan Kuantitatif, Literasi Ilmu Pengetahuan (saintek dan soshum), Literasi Bahasa Inggris, Penalaran Matematika. Dalam tiap minggu, bagi topik ke hari Senin–Jumat dan pastikan ketujuh subtes tersentuh. Tiap topik berisi tujuan belajar, ringkasan singkat, dan kolom link sumber yang bisa saya isi. Jangan mengarang link.

## Kuis pemahaman malam
- 10 soal (mode ujian sekolah: 5): sekitar 70% dari materi yang dicentang hari itu, sisanya dari kesalahan lama. Jika belum ada yang dicentang atau belum ada kesalahan, pakai topik minggu berjalan.
- Pilihan ganda A–E dengan timer. Kunci dan penjelasan muncul setelah dikirim.
- Skor di bawah 70: topik dijadwalkan ulang. Salah: masuk buku kesalahan, diulang setelah 1, 3, dan 7 hari.
- Soal dibuat dengan Gemini API di server berdasarkan topik hari itu, divalidasi formatnya, lalu disimpan. Sediakan tombol "Soal ini salah" (tidak dihitung) dan impor soal manual (JSON/CSV). Jika API gagal, pakai bank soal tersimpan. Sediakan minimal 5 soal contoh per subtes. Beri label "soal latihan buatan AI, bukan soal resmi".

## Fitur lain
- Halaman Hari Ini: kegiatan sekarang, berikutnya, hitung mundur.
- Notifikasi push 10 menit sebelum kegiatan, dengan tunda. Jelaskan di aplikasi bahwa ini bukan alarm dan bisa terlambat.
- Checklist harian.
- Streak: hari sukses jika minimal 20 menit UTBK dan 10 menit gerak. Jika hari itu tidak ada jadwal olahraga, syaratnya hanya UTBK. Sabtu: tryout mini dihitung sebagai UTBK. Minggu tidak memutus streak. 1 nyawa cadangan per minggu.
- Rekap mingguan: persentase selesai, skor kuis per subtes, topik lemah, saran pengurangan jadwal jika selesai di bawah 60%.
- Hitung mundur: daftar UTBK 29 Maret–5 April 2027, tes 20–29 April 2027 (bisa diedit).
- Catatan nilai tryout dengan grafik, timer fokus 25/5, daftar lomba (tenggat, status, sertifikat), ekspor data.

## Materi koding dan olahraga (bisa diedit)
Koding: minggu 1–2 rapikan portofolio dan README; 3–5 JavaScript/TypeScript; 6–8 React/Next.js; 9–11 database dan keamanan; 12–14 UI/UX dan deploy; 15–17 ringan, hanya perbaikan kecil. Jika ada tenggat lomba, sesi koding boleh dipakai untuk karya lomba.
Olahraga: rotasi teknik cabang, lari ringan, kekuatan, dan peregangan, dengan minimal 1 hari istirahat. Cabang olahraga diisi sendiri di pengaturan.

## Pengaturan tambahan
- Atur tanggal mulai dan selesai tiap mode (libur, sekolah, ujian) agar berganti otomatis. Tanggal masuk semester 2 diisi pengguna.
- Offline: jadwal hari ini dan checklist tetap bisa dibuka dan dicentang, lalu disinkronkan saat online.

## Buka tutup aplikasi (pengguna bebas kapan saja)
- Aplikasi tidak perlu terus terbuka. Login tetap tersimpan.
- Timer dan kuis tersimpan otomatis dan bisa dilanjutkan; hitung waktu dari jam mulai, bukan dari aplikasi yang terbuka.
- Saat dibuka lagi, tampilkan kegiatan yang terlewat: "Sudah dikerjakan" atau "Jadwalkan ulang".
- Centang susulan boleh sampai pukul 12.00 keesokan harinya, dan streak dihitung ulang. Nyawa cadangan baru dipakai setelah batas itu.
- Streak dihitung dari target yang selesai, bukan dari seberapa sering aplikasi dibuka.

## Tahapan
1. Skema database, RLS, login, data awal.
2. Jadwal, Hari Ini, checklist, mode.
3. Penjadwalan ulang beserta unit test aturannya.
4. Materi mingguan, kuis, buku kesalahan.
5. Streak, rekap, fitur lain.
6. PWA, notifikasi (penjadwal server setiap menit, tanpa notifikasi ganda), uji di HP, README, panduan deploy.

## Kriteria selesai
- Menekan "Mau main 120 menit" menghasilkan usulan yang mematuhi semua aturan.
- Data tetap ada setelah aplikasi ditutup.
- Menutup aplikasi di tengah kuis atau timer tidak menghilangkan progres.
- Kuis tetap jalan saat API AI mati.
- Notifikasi teruji di HP.
- Tidak ada kunci rahasia di browser atau repositori.
- Pengguna lain tidak bisa mendaftar atau membaca data.
- Build produksi dan semua unit test lolos.
