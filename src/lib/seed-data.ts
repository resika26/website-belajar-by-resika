import type { BlockCategory, CoreSubtestName, StudyMode } from '@/types/database';

export const ALL_SUBTESTS: CoreSubtestName[] = [
  'Penalaran Umum',
  'Pengetahuan & Pemahaman Umum',
  'Pemahaman Bacaan & Menulis',
  'Pengetahuan Kuantitatif',
  'Literasi Ilmu Pengetahuan',
  'Literasi Bahasa Inggris',
  'Penalaran Matematika',
];

export interface SeedTemplateInput {
  mode: StudyMode;
  day_of_week: number;
  title: string;
  category: BlockCategory;
  start_time: string;
  end_time: string;
  duration_min: number;
  priority: number;
}

export interface SeedTopicInput {
  week_number: number;
  day_of_week: number;
  domain: 'utbk' | 'koding' | 'olahraga';
  subtest: string | null;
  title: string;
  learning_goal: string;
  summary: string;
  sort_order: number;
}

/**
 * Menghasilkan template jadwal awal untuk ketiga mode (Libur, Sekolah, Ujian Sekolah).
 */
export function buildInitialTemplates(): SeedTemplateInput[] {
  const templates: SeedTemplateInput[] = [];

  // 1. Mode LIBUR
  for (let day = 1; day <= 5; day++) {
    templates.push(
      {
        mode: 'libur',
        day_of_week: day,
        title: 'UTBK Materi Utama',
        category: 'utbk',
        start_time: '08:30:00',
        end_time: '09:30:00',
        duration_min: 60,
        priority: 1,
      },
      {
        mode: 'libur',
        day_of_week: day,
        title: 'UTBK Materi Kedua',
        category: 'utbk',
        start_time: '10:00:00',
        end_time: '10:45:00',
        duration_min: 45,
        priority: 1,
      },
      {
        mode: 'libur',
        day_of_week: day,
        title: 'Koding / Lomba',
        category: 'koding',
        start_time: '13:30:00',
        end_time: '15:00:00',
        duration_min: 90,
        priority: 4,
      },
      {
        mode: 'libur',
        day_of_week: day,
        title: 'Olahraga',
        category: 'olahraga',
        start_time: '16:00:00',
        end_time: '17:00:00',
        duration_min: 60,
        priority: 3,
      },
      {
        mode: 'libur',
        day_of_week: day,
        title: 'Kuis Pemahaman',
        category: 'kuis',
        start_time: '19:30:00',
        end_time: '20:00:00',
        duration_min: 30,
        priority: 2,
      },
      {
        mode: 'libur',
        day_of_week: day,
        title: 'Tidur',
        category: 'tidur',
        start_time: '22:00:00',
        end_time: '22:10:00',
        duration_min: 10,
        priority: 5,
      }
    );
  }

  templates.push(
    {
      mode: 'libur',
      day_of_week: 6,
      title: 'Tryout Mini & Pembahasan',
      category: 'tryout',
      start_time: '08:30:00',
      end_time: '10:00:00',
      duration_min: 90,
      priority: 1,
    },
    {
      mode: 'libur',
      day_of_week: 0,
      title: 'Rencana Minggu Depan',
      category: 'evaluasi',
      start_time: '19:00:00',
      end_time: '19:15:00',
      duration_min: 15,
      priority: 5,
    }
  );

  // 2. Mode SEKOLAH (olahraga 3x: Sen, Rab, Jum; koding 2x: Sel, Kam)
  for (let day = 1; day <= 5; day++) {
    if (day === 1 || day === 3 || day === 5) {
      templates.push({
        mode: 'sekolah',
        day_of_week: day,
        title: 'Olahraga',
        category: 'olahraga',
        start_time: '16:30:00',
        end_time: '17:00:00',
        duration_min: 30,
        priority: 3,
      });
    }
    if (day === 2 || day === 4) {
      templates.push({
        mode: 'sekolah',
        day_of_week: day,
        title: 'Koding / Lomba',
        category: 'koding',
        start_time: '18:00:00',
        end_time: '18:30:00',
        duration_min: 30,
        priority: 4,
      });
    }
    templates.push(
      {
        mode: 'sekolah',
        day_of_week: day,
        title: 'UTBK Harian',
        category: 'utbk',
        start_time: '19:00:00',
        end_time: '19:45:00',
        duration_min: 45,
        priority: 1,
      },
      {
        mode: 'sekolah',
        day_of_week: day,
        title: 'Kuis Pemahaman',
        category: 'kuis',
        start_time: '20:00:00',
        end_time: '20:15:00',
        duration_min: 15,
        priority: 2,
      }
    );
  }

  templates.push(
    {
      mode: 'sekolah',
      day_of_week: 6,
      title: 'Tryout Mini & Pembahasan',
      category: 'tryout',
      start_time: '08:30:00',
      end_time: '10:00:00',
      duration_min: 90,
      priority: 1,
    },
    {
      mode: 'sekolah',
      day_of_week: 0,
      title: 'Rencana Minggu Depan',
      category: 'evaluasi',
      start_time: '19:00:00',
      end_time: '19:15:00',
      duration_min: 15,
      priority: 5,
    }
  );

  // 3. Mode UJIAN SEKOLAH (hanya 20 menit UTBK & 10 menit kuis)
  for (let day = 1; day <= 5; day++) {
    templates.push(
      {
        mode: 'ujian_sekolah',
        day_of_week: day,
        title: 'UTBK Ringan (Mode Ujian)',
        category: 'utbk',
        start_time: '19:00:00',
        end_time: '19:20:00',
        duration_min: 20,
        priority: 1,
      },
      {
        mode: 'ujian_sekolah',
        day_of_week: day,
        title: 'Kuis Ringan (5 Soal)',
        category: 'kuis',
        start_time: '19:30:00',
        end_time: '19:40:00',
        duration_min: 10,
        priority: 2,
      }
    );
  }

  templates.push(
    {
      mode: 'ujian_sekolah',
      day_of_week: 6,
      title: 'Tryout Mini Ringan',
      category: 'tryout',
      start_time: '09:00:00',
      end_time: '09:30:00',
      duration_min: 30,
      priority: 1,
    },
    {
      mode: 'ujian_sekolah',
      day_of_week: 0,
      title: 'Rencana Minggu Depan',
      category: 'evaluasi',
      start_time: '19:00:00',
      end_time: '19:15:00',
      duration_min: 15,
      priority: 5,
    }
  );

  return templates;
}

const WEEKLY_THEMES: Array<{
  week: number;
  theme: string;
  subtopics: Record<CoreSubtestName, { title: string; goal: string; summary: string }>;
  coding: { title: string; goal: string; summary: string };
}> = [
  {
    week: 1,
    theme: 'Tryout Awal & Pemetaan Kemampuan',
    subtopics: {
      'Penalaran Umum': {
        title: 'Diagnostik Penalaran Umum',
        goal: 'Mengenali pola soal logika dasar dan mengukur kecepatan awal.',
        summary: 'Kerjakan paket diagnostik penalaran deduktif-induktif dan catat jenis soal yang menyita waktu.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Diagnostik Makna & Hubungan Kata',
        goal: 'Mengukur ketepatan memahami kosakata dan makna tersirat paragraf.',
        summary: 'Latih identifikasi ide utama singkat dan padanan kata tanpa menebak terburu-buru.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Diagnostik Kalimat Efektif & Ejaan',
        goal: 'Menemukan kelemahan dasar pada PUEBI/EYD dan struktur kalimat.',
        summary: 'Fokus pada subjek-predikat, tanda baca koma/titik, dan perbaikan kalimat tidak baku.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Diagnostik Operasi Bilangan & Aljabar Dasar',
        goal: 'Memetakan penguasaan berhitung cepat dan konsep aljabar dasar.',
        summary: 'Evaluasi ketelitian pada pecahan, pangkat, dan perbandingan sederhana.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Diagnostik Teks Saintek & Soshum',
        goal: 'Membiasakan membaca stimulus teks ilmiah dan sosial secara teliti.',
        summary: 'Latih mengekstrak fakta eksplisit dari bacaan sains populer dan fenomena sosial.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Diagnostik Reading Comprehension',
        goal: 'Mengukur pemahaman teks bahasa Inggris tingkat dasar-menengah.',
        summary: 'Latih skimming topik paragraf dan mencari informasi spesifik (detail question).',
      },
      'Penalaran Matematika': {
        title: 'Diagnostik Konteks Matematika Nyata',
        goal: 'Mengenal tipe soal cerita kontekstual UTBK.',
        summary: 'Ubah deskripsi masalah sehari-hari menjadi model matematika sederhana.',
      },
    },
    coding: {
      title: 'Rapikan Portofolio & README Proyek',
      goal: 'Menyusun dokumentasi proyek RPL agar rapi dan mudah dibaca.',
      summary: 'Perbarui deskripsi repo, screenshot hasil karya, cara install, dan daftar fitur utama.',
    },
  },
  {
    week: 2,
    theme: 'Aljabar, Persen, dan EYD',
    subtopics: {
      'Pengetahuan Kuantitatif': {
        title: 'Aljabar Linear & Persen',
        goal: 'Menyelesaikan persamaan linear satu/dua variabel serta diskon/pajak/persen.',
        summary: 'Gunakan pemisalan sederhana dan konversi cepat persen ke pecahan untuk menghemat waktu.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'EYD V: Huruf Kapital, Miring, & Tanda Baca',
        goal: 'Menguasai aturan ejaan terbaru dalam penyuntingan teks.',
        summary: 'Bedakan penggunaan kata depan di/ke/dari dengan imbuhan di-/ke- serta koma sebelum konjungsi.',
      },
      'Penalaran Umum': {
        title: 'Penalaran Kuantitatif Persentase & Perbandingan',
        goal: 'Menganalisis kenaikan/penurunan persentase dalam data narasi.',
        summary: 'Perhatikan basis persentase awal agar tidak terjebak perbandingan yang terbalik.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Imbuhan & Pembentukan Kata',
        goal: 'Memahami pergeseran makna akibat afiksasi dan kata baku.',
        summary: 'Bandingkan bentuk aktif/pasif dan ketepatan diksi sesuai konteks kalimat.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Membaca Grafik Persentase Saintek & Soshum',
        goal: 'Menafsirkan tren persentase pada tabel dan grafik fenomena alam/ekonomi.',
        summary: 'Cek satuan sumbu, tahun dasar, dan selisih poin persen vs persen relatif.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Skimming & Scanning Main Topic',
        goal: 'Menemukan topik utama teks bahasa Inggris dalam waktu kurang dari 90 detik.',
        summary: 'Baca kalimat pertama tiap paragraf dan kata kunci yang berulang.',
      },
      'Penalaran Matematika': {
        title: 'Aplikasi Persen & Aljabar dalam Kasus Nyata',
        goal: 'Menghitung bunga sederhana, untung-rugi, dan campuran berbasis aljabar.',
        summary: 'Tuliskan variabel yang ditanya lebih dulu sebelum menyusun persamaan.',
      },
    },
    coding: {
      title: 'Rapikan Struktur Repo & Portofolio Web',
      goal: 'Melengkapi halaman portofolio dan menstandarkan struktur folder proyek.',
      summary: 'Bersihkan file tidak terpakai, tambah badge/teknologi di README, dan uji tautan demo.',
    },
  },
  {
    week: 3,
    theme: 'Logika Deduktif & Kosakata Inggris',
    subtopics: {
      'Penalaran Umum': {
        title: 'Logika Deduktif: Silogisme, Modus Ponens & Tollens',
        goal: 'Menarik kesimpulan sah dari dua atau lebih premis bersyarat.',
        summary: 'Ingat ekuivalensi p -> q dengan ~q -> ~p dan hindari sesat pikir membalik implikasi.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Vocabulary in Context & Synonym',
        goal: 'Menebak makna kata sulit bahasa Inggris dari petunjuk konteks kalimat.',
        summary: 'Perhatikan kata hubung kontras (although, however) atau penjelasan setelah koma.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Sinonim, Antonim, & Hubungan Semantik',
        goal: 'Menentukan relasi makna kata dalam paragraf bahasa Indonesia.',
        summary: 'Uji substitusi kata pengganti langsung ke dalam kalimat asli.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Konjungsi Antarkalimat & Intrakalimat',
        goal: 'Memilih kata hubung yang tepat untuk menjaga koherensi paragraf.',
        summary: 'Bedakan konjungsi pertentangan, sebab-akibat, dan penambahan beserta tanda komanya.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Logika Bilangan & Pertidaksamaan',
        goal: 'Menentukan syarat nilai variabel pada pertidaksamaan dasar.',
        summary: 'Waspadai pembalikan tanda pertidaksamaan saat mengalikan atau membagi bilangan negatif.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Penarikan Simpulan Teks Eksperimen Sains',
        goal: 'Menentukan kesimpulan yang didukung penuh oleh data eksperimen.',
        summary: 'Pisahkan variabel bebas, terikat, dan kontrol saat membaca deskripsi percobaan.',
      },
      'Penalaran Matematika': {
        title: 'Pernyataan Bersyarat & Kecukupan Data',
        goal: 'Menilai apakah informasi (1) dan (2) cukup untuk menjawab soal.',
        summary: 'Uji kondisi (1) saja lalu (2) saja secara terpisah sebelum menggabungkan keduanya.',
      },
    },
    coding: {
      title: 'Dasar JavaScript Modern (ES6+)',
      goal: 'Menguasai array methods, destructuring, dan async/await.',
      summary: 'Latih map, filter, reduce, serta penanganan Promise dengan try/catch yang bersih.',
    },
  },
  {
    week: 4,
    theme: 'Deret, Pola, dan Ide Pokok',
    subtopics: {
      'Penalaran Umum': {
        title: 'Deret Angka & Pola Bilangan',
        goal: 'Mengenali pola selisih bertingkat, larik ganda, dan pola Fibonacci.',
        summary: 'Cek selisih antar suku berurutan dulu, lalu cek lompat dua jika selisih acak.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Menentukan Ide Pokok & Kalimat Utama',
        goal: 'Membedakan gagasan utama dengan kalimat penjelas.',
        summary: 'Cari kalimat paling umum yang merangkum keseluruhan isi paragraf.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Kepaduan Paragraf & Kalimat Sumbang',
        goal: 'Mendeteksi kalimat yang menyimpang dari topik paragraf.',
        summary: 'Periksa kesesuaian subjek pembicaraan tiap kalimat dengan ide pokok.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Barisan & Deret Aritmetika-Geometri',
        goal: 'Menghitung suku ke-n dan jumlah n suku pertama dengan cepat.',
        summary: 'Gunakan sifat simetri suku tengah untuk mempercepat penjumlahan deret aritmetika.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Pola Data Sosial & Tren Sejarah/Ekonomi',
        goal: 'Membaca pola perubahan antar periode pada bacaan soshum.',
        summary: 'Bandingkan faktor pendorong di balik perubahan tren antar dekade atau wilayah.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Paragraph Purpose & Organization',
        goal: 'Memahami tujuan penulis menyusun paragraf (compare, cause, example).',
        summary: 'Identifikasi kata transisi seperti "for instance", "in contrast", atau "as a result".',
      },
      'Penalaran Matematika': {
        title: 'Pola Berulang dalam Masalah Sehari-hari',
        goal: 'Menyelesaikan soal jadwal berulang, siklus hari, dan susunan pola benda.',
        summary: 'Gunakan sisa pembagian (modulo) untuk menentukan posisi setelah siklus panjang.',
      },
    },
    coding: {
      title: 'TypeScript Fundamental: Tipe & Interface',
      goal: 'Menulis fungsi dan objek bertipe aman dengan TypeScript.',
      summary: 'Pahami union types, interface, generics sederhana, dan menghindari tipe any.',
    },
  },
  {
    week: 5,
    theme: 'Fungsi, Persamaan, dan Main Idea',
    subtopics: {
      'Pengetahuan Kuantitatif': {
        title: 'Fungsi Linear, Kuadrat, & Komposisi',
        goal: 'Menentukan nilai fungsi, invers sederhana, dan titik potong sumbu.',
        summary: 'Cek domain dan substitusikan titik uji untuk memverifikasi grafik fungsi.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Main Idea & Author Tone/Attitude',
        goal: 'Menentukan gagasan utama keseluruhan teks dan sikap penulis.',
        summary: 'Amati kata sifat bermuatan nilai (optimistic, skeptical, neutral) di paragraf penutup.',
      },
      'Penalaran Umum': {
        title: 'Penalaran Analitik & Urutan Posisi',
        goal: 'Menyusun tabel syarat untuk soal tempat duduk atau jadwal berurutan.',
        summary: 'Mulai dari syarat yang paling pasti/terikat sebelum menguji kemungkinan bercabang.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Makna Kiasan, Ungkapan, & Perumpamaan',
        goal: 'Menafsirkan makna konotatif dalam teks sastra maupun non-sastra.',
        summary: 'Lihat konteks emosi dan situasi kalimat sebelum menyimpulkan arti ungkapan.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Kalimat Efektif: Kehematan & Kesejajaran',
        goal: 'Menghilangkan pleonasme dan menyamakan bentuk kata dalam rincian.',
        summary: 'Pastikan unsur paralel memiliki imbuhan atau kelas kata yang setara.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Hubungan Variabel dalam Fenomena Alam',
        goal: 'Memahami hubungan berbanding lurus/terbalik dari teks fisika/kimia/biologi.',
        summary: 'Catat apa yang terjadi pada variabel hasil ketika satu faktor dinaikkan.',
      },
      'Penalaran Matematika': {
        title: 'Optimasi Fungsi & Persamaan Kuadrat Kontekstual',
        goal: 'Mencari nilai maksimum/minimum keuntungan atau luas dari soal cerita.',
        summary: 'Gunakan sumbu simetri -b/(2a) untuk titik optimum fungsi kuadrat.',
      },
    },
    coding: {
      title: 'Latihan Algoritma & DOM/API di TypeScript',
      goal: 'Menggabungkan logika pemecahan masalah dengan fetch data asinkron.',
      summary: 'Bangun modul kecil bertipe ketat dengan validasi input dan error handling.',
    },
  },
  {
    week: 6,
    theme: 'Geometri & Data Sains',
    subtopics: {
      'Pengetahuan Kuantitatif': {
        title: 'Geometri Datar: Sudut, Segitiga, & Lingkaran',
        goal: 'Menghitung sudut berpelurus/sehadap, Pythagoras, luas, dan keliling.',
        summary: 'Gambar sketsa cepat dan tandai sudut yang sama besar terlebih dahulu.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Membaca Data Eksperimen Sains (Tabel & Grafik)',
        goal: 'Menilai validitas hipotesis berdasarkan data hasil pengamatan.',
        summary: 'Bandingkan kelompok kontrol dan perlakuan secara angka persisnya.',
      },
      'Penalaran Umum': {
        title: 'Analisis Kesesuaian Pernyataan dengan Fakta',
        goal: 'Memilih pernyataan yang pasti benar atau pasti salah dari teks.',
        summary: 'Waspadai kata mutlak seperti "selalu", "semua", dan "tidak pernah".',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Kata Rujukan & Kohesi Leksikal',
        goal: 'Menentukan acuan kata ganti seperti "tersebut", "hal ini", dan "mereka".',
        summary: 'Periksa kalimat tepat sebelum kata rujukan muncul untuk mencocokkan maknanya.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Penulisan Kata Serapan & Istilah Ilmiah',
        goal: 'Mengidentifikasi bentuk baku kata serapan bahasa asing/daerah.',
        summary: 'Biasakan membandingkan ejaan baku KBBI untuk istilah populer yang sering salah tulis.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Specific Detail & True/False Statements',
        goal: 'Mencocokkan detail teks Inggris tanpa terjebak parafrasa menyesatkan.',
        summary: 'Gunakan kata kunci angka, nama tokoh, atau tahun untuk langsung ke lokasi kalimat.',
      },
      'Penalaran Matematika': {
        title: 'Geometri Ruang & Pengukuran Nyata',
        goal: 'Menghitung volume, luas permukaan, dan jarak dalam konteks bangunan/wadah.',
        summary: 'Samakan seluruh satuan (cm, m, liter) sebelum melakukan perkalian.',
      },
    },
    coding: {
      title: 'Dasar React: Komponen, Props, & State',
      goal: 'Membuat komponen UI reusable dan mengelola state lokal dengan benar.',
      summary: 'Pahami siklus render, lifting state up, dan key pada list rendering.',
    },
  },
  {
    week: 7,
    theme: 'Statistika & Teks Sosial-Humaniora',
    subtopics: {
      'Pengetahuan Kuantitatif': {
        title: 'Statistika Dasar: Mean, Median, Modus, Jangkauan',
        goal: 'Menghitung ukuran pemusatan dan efek penambahan/pengurangan data.',
        summary: 'Gunakan total nilai (jumlah data × rata-rata) untuk soal rata-rata gabungan.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Teks Sosial-Humaniora: Kebijakan Publik & Sejarah',
        goal: 'Menganalisis argumen, dampak sosial, dan sudut pandang dalam teks soshum.',
        summary: 'Bedakan antara fakta historis/statistik dengan opini atau rekomendasi penulis.',
      },
      'Penalaran Umum': {
        title: 'Penalaran Data Statistik Sederhana',
        goal: 'Membandingkan rata-rata dan distribusi data antar kelompok.',
        summary: 'Ingat bahwa rata-rata tinggi bisa dipengaruhi satu nilai ekstrem (outlier).',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Gaya Bahasa & Tujuan Penulis',
        goal: 'Mengidentifikasi nada tulisan (informatif, persuasif, kritis).',
        summary: 'Perhatikan pilihan kata ajakan atau evaluasi dari penulis di bagian akhir teks.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Ringkasan & Judul Bacaan yang Tepat',
        goal: 'Memilih judul yang mencakup seluruh isi teks secara ringkas dan akurat.',
        summary: 'Hindari judul yang terlalu sempit (hanya bahas 1 paragraf) atau terlalu luas.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Comparing Two Short Texts / Opinions',
        goal: 'Membandingkan persamaan dan perbedaan pandangan antara dua penulis.',
        summary: 'Buat catatan 1 kalimat untuk inti sikap Text 1 dan Text 2.',
      },
      'Penalaran Matematika': {
        title: 'Interpretasi Diagram Batang, Lingkaran, & Sebaran',
        goal: 'Menghitung proporsi dan proyeksi dari diagram data dunia nyata.',
        summary: 'Ubah sudut derajat atau persen diagram lingkaran ke jumlah absolut sebelum menghitung selisih.',
      },
    },
    coding: {
      title: 'Next.js App Router & Routing',
      goal: 'Membuat halaman Server Component, Client Component, dan API Route.',
      summary: 'Pisahkan kode server (akses rahasia/DB) dari komponen interaktif di browser.',
    },
  },
  {
    week: 8,
    theme: 'Peluang & Inference Bahasa Inggris',
    subtopics: {
      'Pengetahuan Kuantitatif': {
        title: 'Kaidah Pencacahan, Permutasi, Kombinasi, & Peluang',
        goal: 'Membedakan kapan urutan diperhatikan (permutasi) dan tidak (kombinasi).',
        summary: 'Gunakan aturan pengisian tempat untuk masalah menyusun angka/kode.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Inference & Implied Meaning',
        goal: 'Menarik kesimpulan tersirat yang paling logis dari teks bahasa Inggris.',
        summary: 'Jawaban inference tidak boleh mengada-ada di luar bukti teks.',
      },
      'Penalaran Umum': {
        title: 'Kemungkinan & Logika Pengandaian',
        goal: 'Menentukan skenario yang masih mungkin terjadi dari sekumpulan aturan.',
        summary: 'Eliminasi opsi yang melanggar minimal satu aturan pada soal.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Kalimat yang Semakna (Parafrasa)',
        goal: 'Memilih kalimat lain yang memiliki arti identik dengan kalimat soal.',
        summary: 'Pastikan pelaku, tindakan, dan syarat dalam kalimat tidak berubah makna.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Penggunaan Preposisi & Kata Baku',
        goal: 'Memperbaiki kesalahan preposisi dalam kalimat resmi.',
        summary: 'Cek pasangan kata baku seperti "terdiri atas", "bergantung pada", bukan "tergantung dari".',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Aplikasi Sains: Lingkungan & Energi',
        goal: 'Memahami proses sebab-akibat ilmiah dari teks bertema ekologi/energi.',
        summary: 'Ikuti alur proses langkah demi langkah yang dijelaskan bacaan.',
      },
      'Penalaran Matematika': {
        title: 'Peluang Kejadian Majemuk & Pengambilan Sampel',
        goal: 'Menghitung peluang dengan atau tanpa pengembalian pada soal cerita.',
        summary: 'Periksa apakah jumlah ruang sampel berkurang pada pengambilan kedua.',
      },
    },
    coding: {
      title: 'Integrasi Next.js + Tailwind UI Responsif',
      goal: 'Mendesain antarmuka mobile-first yang nyaman dan cepat.',
      summary: 'Terapkan layout grid/flex adaptif serta state loading dan error yang jelas.',
    },
  },
  {
    week: 9,
    theme: 'Soal Cerita & Makna Kata',
    subtopics: {
      'Penalaran Matematika': {
        title: 'Soal Cerita Jarak, Kecepatan, Waktu, & Debit',
        goal: 'Menyelesaikan soal berpapasan, menyusul, dan waktu kerja bersama.',
        summary: 'Gunakan laju gabungan (1/t1 + 1/t2) untuk soal pekerjaan bersama.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Makna Kata Leksikal vs Kontekstual',
        goal: 'Menentukan arti kata yang paling sesuai dengan konteks kalimat.',
        summary: 'Satu kata bisa bermakna berbeda di bidang ekonomi, biologi, atau sastra.',
      },
      'Penalaran Umum': {
        title: 'Soal Cerita Logika Perbandingan',
        goal: 'Mengurutkan usia, nilai, atau jarak dari beberapa petunjuk verbal.',
        summary: 'Tulis simbol > atau < secara vertikal agar urutan langsung terlihat.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Pemilihan Kata (Diksi) yang Tepat',
        goal: 'Mengganti kata kurang tepat agar sesuai kaidah ragam ilmiah.',
        summary: 'Hindari kata percakapan sehari-hari dalam paragraf formal.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Perbandingan Senilai & Berbalik Nilai',
        goal: 'Membedakan masalah pekerja-waktu vs bahan-produksi.',
        summary: 'Jika satu naik membuat yang lain turun (mis. pekerja vs hari), kalikan sejajar.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Bacaan Ekonomi & Demografi',
        goal: 'Memahami istilah dasar pertumbuhan penduduk, inflasi, dan produktivitas.',
        summary: 'Fokus pada definisi yang disediakan bacaan, bukan hafalan semata.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Pronoun Reference & Cohesion',
        goal: 'Menentukan kata benda yang dirujuk oleh it, they, which, atau such.',
        summary: 'Cocokkan jumlah tunggal/jamak antara pronoun dan kandidat noun sebelumnya.',
      },
    },
    coding: {
      title: 'Desain Database PostgreSQL & Relasi',
      goal: 'Merancang tabel, primary key, foreign key, dan indeks yang efisien.',
      summary: 'Hindari duplikasi data berlebih dan pastikan constraint validasi terpasang di DB.',
    },
  },
  {
    week: 10,
    theme: 'Penalaran Induktif & Sebab-Akibat',
    subtopics: {
      'Penalaran Umum': {
        title: 'Penalaran Induktif: Generalisasi, Analogi, & Kausalitas',
        goal: 'Menilai kekuatan simpulan induktif dan menguji argumen sebab-akibat.',
        summary: 'Bedakan korelasi (terjadi bersamaan) dengan kausalitas (sebab langsung).',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Hubungan Sebab-Akibat & Penggabungan Kalimat',
        goal: 'Menggabungkan dua kalimat menjadi satu kalimat majemuk bertingkat yang tepat.',
        summary: 'Pilih konjungsi sebab, akibat, atau syarat yang tidak mengubah makna asli.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Memperkuat & Memperlemah Argumen',
        goal: 'Menentukan informasi baru yang mendukung atau membantah klaim teks.',
        summary: 'Cari celah asumsi tersembunyi antara bukti dan klaim penulis.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Sistem Persamaan & Matriks Dasar',
        goal: 'Menyelesaikan sistem persamaan cepat dengan eliminasi/substitusi cerdas.',
        summary: 'Terkadang menjumlahkan dua persamaan langsung menghasilkan ekspresi yang ditanya.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Analisis Dampak Berantai dalam Sains & Sosial',
        goal: 'Melacak rantai sebab-akibat pada bacaan panjang lintas paragraf.',
        summary: 'Buat panah ringkas di kertas coretan: A memicu B lalu berdampak ke C.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Cause-Effect & Argument Evaluation in English',
        goal: 'Mengenali argumen pendukung dan pelemah dalam esai opini berbahasa Inggris.',
        summary: 'Cek kata kunci: leads to, undermines, supports, contradicts.',
      },
      'Penalaran Matematika': {
        title: 'Pemodelan Masalah Pertumbuhan & Peluruhan',
        goal: 'Menghitung perubahan bertahap per periode waktu.',
        summary: 'Hitung langkah per periode untuk periode pendek dan rumus eksponensial untuk periode panjang.',
      },
    },
    coding: {
      title: 'Keamanan Web: Auth, RLS, & Secret Handling',
      goal: 'Melindungi data pengguna dan menjaga kunci API tetap hanya di server.',
      summary: 'Terapkan Row Level Security, validasi input server-side, dan proteksi endpoint.',
    },
  },
  {
    week: 11,
    theme: 'Ulang 2 Subtes Terlemah',
    subtopics: {
      'Penalaran Umum': {
        title: 'Penguatan Logika & Pola (Audit Kelemahan)',
        goal: 'Menutup celah kesalahan paling sering pada Penalaran Umum.',
        summary: 'Ulang kembali catatan salah dari buku kesalahan minggu 1–10.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Penguatan Pemahaman Teks & Semantik',
        goal: 'Meningkatkan akurasi pada soal makna tersirat dan kepaduan teks.',
        summary: 'Latih disiplin membaca pertanyaan dulu sebelum memindai teks.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Penguatan EYD & Kalimat Efektif',
        goal: 'Memastikan nol kesalahan ceroboh pada soal ejaan dan tanda baca.',
        summary: 'Buat daftar aturan ejaan yang paling sering keliru.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Penguatan Subtes Kuantitatif Terlemah',
        goal: 'Melatih ulang 2 topik kuantitatif dengan skor terendah.',
        summary: 'Kerjakan soal bertahap dari tingkat sedang hingga HOTS tanpa melompati langkah.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Penguatan Analisis Stimulus Saintek-Soshum',
        goal: 'Mempercepat ekstraksi informasi dari bacaan padat.',
        summary: 'Tandai kata kunci penting agar tidak perlu membaca ulang satu paragraf penuh.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Penguatan Inference & Kosakata Akademik',
        goal: 'Mengatasi teks bahasa Inggris bertema sains atau sosial yang kompleks.',
        summary: 'Catat 15–20 kosakata akademik baru yang muncul di latihan sebelumnya.',
      },
      'Penalaran Matematika': {
        title: 'Penguatan Pemodelan Soal Cerita Kompleks',
        goal: 'Melatih ketahanan fokus menyelesaikan soal cerita multi-langkah.',
        summary: 'Pecah satu soal panjang menjadi 2–3 sub-pertanyaan kecil.',
      },
    },
    coding: {
      title: 'Audit Keamanan & Uji Fitur Aplikasi',
      goal: 'Menguji alur autentikasi, validasi, dan pencegahan error di proyek sendiri.',
      summary: 'Simulasikan input tidak valid dan pastikan aplikasi memberi pesan error yang aman.',
    },
  },
  {
    week: 12,
    theme: 'Tryout Penuh 1 & Evaluasi Menyeluruh',
    subtopics: {
      'Penalaran Umum': {
        title: 'Simulasi Blok Penalaran Umum',
        goal: 'Menjaga akurasi di bawah tekanan batas waktu resmi.',
        summary: 'Terapkan strategi skip soal > 90 detik lalu kembali di akhir sesi.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Simulasi Blok PPU',
        goal: 'Menjaga tempo baca agar tidak kehabisan waktu di 5 nomor terakhir.',
        summary: 'Targetkan rata-rata 45–60 detik per soal.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Simulasi Blok PBM',
        goal: 'Menguji ketelitian menyunting teks dalam kondisi lelah.',
        summary: 'Periksa kembali tanda baca dan kata baku pada soal penyuntingan.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Simulasi Blok Pengetahuan Kuantitatif',
        goal: 'Menguji manajemen pengerjaan soal berhitung dan kecukupan data.',
        summary: 'Prioritaskan soal konsep yang paling cepat diselesaikan lebih dulu.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Simulasi Blok Literasi Bahasa Indonesia',
        goal: 'Menjaga konsentrasi pada bacaan panjang di paruh akhir tryout.',
        summary: 'Gunakan teknik membaca aktif: catat inti tiap paragraf secara mental.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Simulasi Blok Literasi Bahasa Inggris',
        goal: 'Menjaga akurasi saat menghadapi beberapa teks beruntun.',
        summary: 'Jangan terpaku menerjemahkan kata per kata; tangkap ide utamanya.',
      },
      'Penalaran Matematika': {
        title: 'Simulasi Blok Penalaran Matematika',
        goal: 'Menuntaskan blok terakhir dengan strategi pemilihan soal yang matang.',
        summary: 'Catat soal yang terasa mudah tetapi panjang perhitungannya untuk dikerjakan di putaran kedua.',
      },
    },
    coding: {
      title: 'UI/UX Polish: Aksesibilitas & Dark Mode',
      goal: 'Memperbaiki kontras, ukuran sentuh mobile, dan kejelasan feedback UI.',
      summary: 'Uji tampilan di layar HP dan pastikan semua tombol mudah dijangkau ibu jari.',
    },
  },
  {
    week: 13,
    theme: 'Tryout & Perbaikan Terarah',
    subtopics: {
      'Penalaran Umum': {
        title: 'Bedah Kesalahan Penalaran Umum TO 1',
        goal: 'Memperbaiki pola pikir pada soal yang salah saat tryout.',
        summary: 'Bandingkan alasan memilih jawaban salah dengan langkah kunci pembahasan.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Bedah Kesalahan PPU TO 1',
        goal: 'Mengurangi kesalahan jebakan diksi yang mirip.',
        summary: 'Rangkum perbedaan makna kata yang sering tertukar.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Bedah Kesalahan PBM TO 1',
        goal: 'Menajamkan kepekaan terhadap kalimat tidak efektif.',
        summary: 'Ulangi soal penyuntingan yang sempat ragu saat tryout.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Bedah Kesalahan Kuantitatif TO 1',
        goal: 'Membedakan salah konsep vs salah hitung.',
        summary: 'Jika salah hitung, latih kebiasaan cek ulang angka akhir selama 5 detik.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Bedah Kesalahan Literasi Sains-Sosial TO 1',
        goal: 'Menghindari kesimpulan yang terlalu jauh dari teks.',
        summary: 'Latih memverifikasi setiap kata pada opsi jawaban terhadap teks.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Bedah Kesalahan Literasi Inggris TO 1',
        goal: 'Memperkuat pemahaman teks yang sebelumnya rendah skornya.',
        summary: 'Baca ulang teks salah tanpa timer untuk memahami struktur kalimat panjang.',
      },
      'Penalaran Matematika': {
        title: 'Bedah Kesalahan Penalaran Matematika TO 1',
        goal: 'Memperbaiki pemodelan soal cerita yang keliru.',
        summary: 'Tuliskan ulang langkah penyelesaian dengan rapi di buku kesalahan.',
      },
    },
    coding: {
      title: 'Persiapan Deploy & Environment Production',
      goal: 'Menyiapkan build produksi tanpa error TypeScript maupun ESLint.',
      summary: 'Periksa environment variables, build log, dan konfigurasi cache.',
    },
  },
  {
    week: 14,
    theme: 'Manajemen Waktu & Kecepatan',
    subtopics: {
      'Penalaran Umum': {
        title: 'Latihan Tempo Cepat Penalaran Umum',
        goal: 'Menyelesaikan 10 soal PU dalam 10–12 menit dengan akurasi > 80%.',
        summary: 'Gunakan timer per paket kecil untuk melatih ritme.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Latihan Tempo Cepat PPU',
        goal: 'Memangkas waktu baca berulang pada soal wacana singkat.',
        summary: 'Batasi maksimal 60 detik sebelum mengambil keputusan terbaik.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Latihan Tempo Cepat PBM',
        goal: 'Mengenali kesalahan ejaan dan kalimat dalam sekali baca.',
        summary: 'Fokus langsung pada bagian kalimat yang digarisbawahi atau ditanya.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Strategi Estimasi & Eliminasi Opsi Cepat',
        goal: 'Menggunakan pendekatan angka bulat/estimasi untuk memangkas hitungan panjang.',
        summary: 'Eliminasi opsi yang mustahil secara tanda (+/-) atau orde besarannya.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Teknik Skimming Wacana Panjang',
        goal: 'Menjaga kecepatan baca 3–4 paragraf padat tanpa kehilangan detail kunci.',
        summary: 'Baca pertanyaan terlebih dahulu untuk mengarahkan fokus mata.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Pacing 20 Menit untuk Teks Panjang Inggris',
        goal: 'Menentukan urutan pengerjaan teks dari yang paling mudah dipahami.',
        summary: 'Kerjakan teks yang topiknya paling familiar lebih dulu.',
      },
      'Penalaran Matematika': {
        title: 'Triage Soal Cerita: Mudah vs Panjang',
        goal: 'Memastikan semua soal mudah-sedang terjawab sebelum waktu habis.',
        summary: 'Jangan menghabiskan 4 menit di satu soal ketika masih ada soal lain belum terbaca.',
      },
    },
    coding: {
      title: 'Deploy ke Hosting & Uji End-to-End',
      goal: 'Melakukan deploy proyek portofolio ke platform gratis dan menguji fitur live.',
      summary: 'Cek performa, responsivitas di HP, dan pastikan tidak ada secret bocor.',
    },
  },
  {
    week: 15,
    theme: 'Tryout Akhir & Kalibrasi Target',
    subtopics: {
      'Penalaran Umum': {
        title: 'Simulasi Akhir Penalaran Umum',
        goal: 'Menstabilkan skor PU pada kondisi menyerupai hari H.',
        summary: 'Fokus pada ketenangan di 5 menit pertama agar ritme terjaga.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Simulasi Akhir PPU',
        goal: 'Menguji konsistensi pemahaman makna dan koherensi.',
        summary: 'Evaluasi apakah masih ada kesalahan berulang di tipe soal tertentu.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Simulasi Akhir PBM',
        goal: 'Memantapkan skor tinggi pada subtes berbasis kaidah.',
        summary: 'Manfaatkan subtes ini sebagai lumbung poin yang stabil.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Simulasi Akhir Pengetahuan Kuantitatif',
        goal: 'Menguji kecepatan aljabar, geometri, statistika, dan peluang terpadu.',
        summary: 'Jaga ketelitian tanda negatif dan satuan akhir.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Simulasi Akhir Literasi Saintek & Soshum',
        goal: 'Menguji daya tahan membaca di sesi panjang.',
        summary: 'Ambil napas singkat 5 detik tiap pergantian teks agar fokus kembali segar.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Simulasi Akhir Literasi Bahasa Inggris',
        goal: 'Memantapkan akurasi inference, tone, dan detail question.',
        summary: 'Hindari terjebak opsi yang terdengar benar tetapi tidak ada di teks.',
      },
      'Penalaran Matematika': {
        title: 'Simulasi Akhir Penalaran Matematika',
        goal: 'Menjaga konsistensi penyelesaian soal kontekstual hingga detik terakhir.',
        summary: 'Sisakan 1 menit terakhir untuk memastikan tidak ada soal kosong jika tidak ada sistem minus.',
      },
    },
    coding: {
      title: 'Mode Ringan: Perbaikan Bug Kecil Portofolio',
      goal: 'Menjaga ritme tanpa membebani persiapan akhir UTBK.',
      summary: 'Perbaiki hal kecil maksimal 30 menit atau alihkan fokus ke persiapan tes.',
    },
  },
  {
    week: 16,
    theme: 'Rangkuman & Buku Kesalahan',
    subtopics: {
      'Penalaran Umum': {
        title: 'Review Rangkuman & Buku Kesalahan PU',
        goal: 'Mengingat kembali seluruh pola jebakan logika yang pernah salah.',
        summary: 'Baca ulang catatan rumus logika dan uji 5 soal dari buku kesalahan.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Review Rangkuman & Buku Kesalahan PPU',
        goal: 'Memastikan pemahaman konsep makna dan hubungan antarkalimat tetap segar.',
        summary: 'Review catatan kosakata dan tipe soal yang sering menipu.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Review Rangkuman EYD & Kalimat Efektif',
        goal: 'Menyegarkan kembali aturan tanda baca dan kata baku.',
        summary: 'Cukup 20–30 menit membaca ringkasan aturan inti tanpa menambah beban baru.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Review Rumus Inti & Buku Kesalahan PK',
        goal: 'Memastikan rumus dasar aljabar, geometri, statistika, peluang siap pakai.',
        summary: 'Ulang soal-soal di buku kesalahan yang dulu terasa paling sulit.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Review Strategi Bacaan Sains & Sosial',
        goal: 'Menyegarkan teknik memindai fakta dan grafik.',
        summary: 'Tinjau kembali pola kesalahan penafsiran grafik di tryout sebelumnya.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Review Daftar Kosakata & Soal Salah Inggris',
        goal: 'Mengunci kembali kosakata akademik yang sudah dikumpulkan.',
        summary: 'Latih 5 soal ulangan dari buku kesalahan tanpa tekanan berlebih.',
      },
      'Penalaran Matematika': {
        title: 'Review Pemodelan & Soal Salah PM',
        goal: 'Memastikan alur pemecahan soal cerita tetap terstruktur.',
        summary: 'Fokus pada kejelasan langkah, bukan menghafal soal.',
      },
    },
    coding: {
      title: 'Mode Ringan: Dokumentasi & Catatan Belajar',
      goal: 'Menjaga kebiasaan ringan tanpa menyita energi UTBK.',
      summary: 'Rapikan catatan atau commit kecil saja jika tidak mengganggu istirahat.',
    },
  },
  {
    week: 17,
    theme: 'Latihan Ringan & Kesiapan Mental',
    subtopics: {
      'Penalaran Umum': {
        title: 'Pemanasan Ringan Penalaran Umum',
        goal: 'Menjaga ketajaman logika tanpa membuat otak kelelahan.',
        summary: 'Kerjakan 3–5 soal ringan untuk menjaga kepercayaan diri.',
      },
      'Pengetahuan & Pemahaman Umum': {
        title: 'Pemanasan Ringan PPU',
        goal: 'Menjaga kelancaran membaca cepat dengan santai.',
        summary: 'Cukup tinjau 1–2 bacaan pendek dan istirahat cukup.',
      },
      'Pemahaman Bacaan & Menulis': {
        title: 'Pemanasan Ringan PBM',
        goal: 'Mengingat prinsip kalimat efektif secara ringkas.',
        summary: 'Tinjau ulang 1 lembar rangkuman EYD.',
      },
      'Pengetahuan Kuantitatif': {
        title: 'Pemanasan Ringan Hitung Cepat',
        goal: 'Menjaga refleks berhitung tanpa mengerjakan soal ekstrem.',
        summary: 'Latih 3–5 soal dasar aljabar dan persen.',
      },
      'Literasi Ilmu Pengetahuan': {
        title: 'Pemanasan Ringan Literasi Bacaan',
        goal: 'Menjaga kenyamanan membaca teks informasi.',
        summary: 'Baca 1 artikel sains/sosial pendek dengan fokus tenang.',
      },
      'Literasi Bahasa Inggris': {
        title: 'Pemanasan Ringan Bahasa Inggris',
        goal: 'Menjaga familiaritas mata terhadap teks bahasa Inggris.',
        summary: 'Tinjau 1 teks singkat dan 5 kosakata inti.',
      },
      'Penalaran Matematika': {
        title: 'Pemanasan Ringan & Persiapan Hari H',
        goal: 'Menutup persiapan dengan tenang, percaya diri, dan tidur cukup.',
        summary: 'Siapkan dokumen ujian, rute lokasi tes, dan jaga waktu tidur pukul 22.00.',
      },
    },
    coding: {
      title: 'Istirahat / Perbaikan Sangat Ringan',
      goal: 'Memberi ruang istirahat penuh menjelang hari tes UTBK.',
      summary: 'Prioritaskan kesehatan, tidur cukup, dan kesiapan ujian UTBK.',
    },
  },
];

// Pembagian 7 subtes ke Senin (1) sampai Jumat (5) agar ketujuh subtes tersentuh tiap minggu
const SUBTEST_DAY_SLOTS: Array<{ day: number; subtest: CoreSubtestName }> = [
  { day: 1, subtest: 'Penalaran Umum' },
  { day: 1, subtest: 'Pengetahuan & Pemahaman Umum' },
  { day: 2, subtest: 'Pemahaman Bacaan & Menulis' },
  { day: 2, subtest: 'Pengetahuan Kuantitatif' },
  { day: 3, subtest: 'Literasi Ilmu Pengetahuan' },
  { day: 4, subtest: 'Literasi Bahasa Inggris' },
  { day: 5, subtest: 'Penalaran Matematika' },
];

const SPORT_ROTATION = [
  {
    day: 1,
    title: 'Teknik Cabang & Kelincahan',
    goal: 'Melatih koordinasi gerak dasar dan teknik cabang pilihan.',
    summary: 'Pemanasan dinamis 5 menit, latihan teknik inti cabang, dan pendinginan.',
  },
  {
    day: 2,
    title: 'Istirahat Aktif / Pemulihan',
    goal: 'Memberi otot waktu pemulihan minimal 1 hari istirahat terstruktur.',
    summary: 'Jalan santai atau istirahat penuh agar tidak overtraining.',
  },
  {
    day: 3,
    title: 'Lari Ringan / Kardio Zona Nyaman',
    goal: 'Menjaga daya tahan jantung dan kesegaran belajar.',
    summary: 'Lari santai/jogging 20–30 menit dengan napas teratur tanpa memforsir.',
  },
  {
    day: 4,
    title: 'Kekuatan Tubuh (Bodyweight)',
    goal: 'Menjaga kekuatan inti dan postur saat lama duduk belajar.',
    summary: 'Push-up, plank, squat ringan sesuai kemampuan + peregangan punggung.',
  },
  {
    day: 5,
    title: 'Peregangan & Mobilitas Penuh',
    goal: 'Mengurangi pegal leher, bahu, dan pinggang setelah pekan belajar.',
    summary: 'Stretching seluruh tubuh 15–30 menit dan pernapasan rileks.',
  },
];

/**
 * Menghasilkan kurikulum lengkap 17 minggu (mulai 21 Desember 2026) untuk UTBK, koding, dan olahraga.
 */
export function buildInitialTopics(): SeedTopicInput[] {
  const topics: SeedTopicInput[] = [];

  for (const w of WEEKLY_THEMES) {
    let sort = 1;

    // 7 Subtes UTBK dibagi ke Senin-Jumat
    for (const slot of SUBTEST_DAY_SLOTS) {
      const item = w.subtopics[slot.subtest];
      topics.push({
        week_number: w.week,
        day_of_week: slot.day,
        domain: 'utbk',
        subtest: slot.subtest,
        title: `M${w.week}: ${item.title}`,
        learning_goal: item.goal,
        summary: item.summary,
        sort_order: sort++,
      });
    }

    // Materi Koding minggu berjalan (Senin & Rabu sebagai jangkar mingguan)
    topics.push({
      week_number: w.week,
      day_of_week: 2,
      domain: 'koding',
      subtest: null,
      title: `M${w.week} Koding: ${w.coding.title}`,
      learning_goal: w.coding.goal,
      summary: w.coding.summary,
      sort_order: sort++,
    });

    // Rotasi Olahraga dengan minimal 1 hari istirahat (Selasa istirahat)
    for (const sport of SPORT_ROTATION) {
      if (sport.day === 2) continue; // hari istirahat tidak dipaksakan jadi blok latihan berat
      topics.push({
        week_number: w.week,
        day_of_week: sport.day,
        domain: 'olahraga',
        subtest: null,
        title: `M${w.week} Olahraga: ${sport.title}`,
        learning_goal: sport.goal,
        summary: sport.summary,
        sort_order: sort++,
      });
    }
  }

  return topics;
}
