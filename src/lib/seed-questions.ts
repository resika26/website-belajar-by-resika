import type { CoreSubtestName } from '@/types/database';

export interface SeedQuestionInput {
  subtest: CoreSubtestName;
  question_text: string;
  options: Record<'A' | 'B' | 'C' | 'D' | 'E', string>;
  correct_option: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation: string;
}

/**
 * Minimal 5 soal contoh per subtes (total 35 soal untuk 7 subtes UTBK).
 * Digunakan sebagai bank soal awal dan fallback saat Gemini API tidak tersedia.
 */
export const SEED_QUESTIONS: SeedQuestionInput[] = [
  // ==================== 1. Penalaran Umum (5 soal) ====================
  {
    subtest: 'Penalaran Umum',
    question_text:
      'Semua siswa kelas XII RPL yang lulus ujian praktik wajib membuat dokumentasi proyek. Sebagian siswa yang wajib membuat dokumentasi proyek juga mengikuti lomba aplikasi. Manakah simpulan yang paling tepat?',
    options: {
      A: 'Semua siswa kelas XII RPL mengikuti lomba aplikasi.',
      B: 'Sebagian siswa yang mengikuti lomba aplikasi adalah siswa yang lulus ujian praktik atau membuat dokumentasi proyek.',
      C: 'Semua siswa yang tidak mengikuti lomba aplikasi tidak lulus ujian praktik.',
      D: 'Sebagian siswa kelas XII RPL tidak membuat dokumentasi proyek karena ikut lomba.',
      E: 'Tidak ada siswa kelas XII RPL yang mengikuti lomba aplikasi.',
    },
    correct_option: 'B',
    explanation:
      'Karena seluruh lulusan ujian praktik wajib membuat dokumentasi proyek dan sebagian pembuat dokumentasi mengikuti lomba, irisan peserta lomba mencakup sebagian pembuat dokumentasi proyek.',
  },
  {
    subtest: 'Penalaran Umum',
    question_text:
      'Jika hari ini hujan deras, maka latihan lari di lapangan dibatalkan. Latihan lari di lapangan hari ini tetap berlangsung. Simpulan yang sah adalah...',
    options: {
      A: 'Hari ini hujan deras.',
      B: 'Hari ini mungkin gerimis atau hujan deras.',
      C: 'Hari ini tidak hujan deras.',
      D: 'Latihan lari dilakukan di dalam ruangan.',
      E: 'Besok latihan lari pasti dibatalkan.',
    },
    correct_option: 'C',
    explanation:
      'Menggunakan Modus Tollens: jika P -> Q dan terjadi ~Q (latihan tidak dibatalkan), maka pasti ~P (hari ini tidak hujan deras).',
  },
  {
    subtest: 'Penalaran Umum',
    question_text:
      'Perhatikan deret bilangan berikut: 4, 7, 12, 19, 28, 39, ... Angka berikutnya adalah...',
    options: {
      A: '48',
      B: '50',
      C: '52',
      D: '54',
      E: '56',
    },
    correct_option: 'C',
    explanation:
      'Selisih antar suku berturut-turut adalah +3, +5, +7, +9, +11 (bilangan ganjil naik). Maka selisih berikutnya +13: 39 + 13 = 52.',
  },
  {
    subtest: 'Penalaran Umum',
    question_text:
      'Dalam lima hari berturut-turut, nilai kuis Raka lebih tinggi daripada Dina. Nilai Bima selalu berada tepat di antara nilai Raka dan Dina. Nilai Sari lebih rendah daripada Dina. Siapakah yang memiliki nilai paling rendah?',
    options: {
      A: 'Raka',
      B: 'Bima',
      C: 'Dina',
      D: 'Sari',
      E: 'Bima dan Dina sama rendah',
    },
    correct_option: 'D',
    explanation:
      'Urutan dari tertinggi ke terendah adalah Raka > Bima > Dina > Sari. Jadi yang paling rendah adalah Sari.',
  },
  {
    subtest: 'Penalaran Umum',
    question_text:
      'Sebuah penelitian mencatat bahwa di kota X, peningkatan penggunaan sepeda listrik selalu diikuti penurunan kemacetan di jalur utama. Manakah informasi berikut yang PALING MEMPERLEMAH klaim bahwa sepeda listrik menyebabkan turunnya kemacetan?',
    options: {
      A: 'Harga sepeda listrik di kota X mengalami kenaikan 10%.',
      B: 'Pada periode yang sama, pemerintah kota X memberlakukan sistem ganjil-genap dan memperluas jalur bus gratis.',
      C: 'Banyak pengguna sepeda listrik merupakan pelajar SMA.',
      D: 'Penjualan helm sepeda ikut meningkat di toko lokal.',
      E: 'Jalur sepeda listrik dicat warna hijau pada akhir tahun.',
    },
    correct_option: 'B',
    explanation:
      'Adanya faktor perancu kuat (ganjil-genap dan bus gratis pada waktu yang sama) melemahkan klaim kausal langsung dari sepeda listrik.',
  },

  // ============ 2. Pengetahuan & Pemahaman Umum (5 soal) ============
  {
    subtest: 'Pengetahuan & Pemahaman Umum',
    question_text:
      'Kalimat: "Ketekunan dalam mengulang materi secara berkala menjadi katalisator peningkatan skor tryout siswa." Makna kata "katalisator" pada kalimat tersebut paling dekat dengan...',
    options: {
      A: 'Penghambat utama',
      B: 'Pemicu yang mempercepat',
      C: 'Tujuan akhir',
      D: 'Syarat mutlak',
      E: 'Pengganti proses',
    },
    correct_option: 'B',
    explanation:
      'Secara kontekstual, katalisator berarti faktor atau unsur yang mempercepat terjadinya suatu perubahan atau peningkatan.',
  },
  {
    subtest: 'Pengetahuan & Pemahaman Umum',
    question_text:
      'Bacalah paragraf berikut: "(1) Banyak pelajar menyusun jadwal belajar yang sangat padat sejak awal semester. (2) Akibatnya, ketika satu kegiatan meleset, seluruh jadwal terasa berantakan. (3) Padahal, jadwal yang baik semestinya memberi ruang penyesuaian yang realistis. (4) Sepatu lari baru biasanya membutuhkan masa adaptasi agar kaki tidak lecet. (5) Dengan jadwal fleksibel, siswa lebih mudah menjaga konsistensi jangka panjang." Kalimat yang tidak padu adalah kalimat nomor...',
    options: {
      A: '(1)',
      B: '(2)',
      C: '(3)',
      D: '(4)',
      E: '(5)',
    },
    correct_option: 'D',
    explanation:
      'Kalimat (1), (2), (3), dan (5) membahas fleksibilitas jadwal belajar, sedangkan kalimat (4) melenceng membahas sepatu lari.',
  },
  {
    subtest: 'Pengetahuan & Pemahaman Umum',
    question_text:
      'Manakah pasangan kata berikut yang memiliki hubungan makna paling mirip dengan "Kering : Dahaga"?',
    options: {
      A: 'Gelap : Lampu',
      B: 'Kosong : Lapar',
      C: 'Bising : Tenang',
      D: 'Basah : Hujan',
      E: 'Tinggi : Puncak',
    },
    correct_option: 'B',
    explanation:
      'Kondisi kurang cairan/kering menimbulkan rasa dahaga; analoginya, kondisi perut kosong menimbulkan rasa lapar.',
  },
  {
    subtest: 'Pengetahuan & Pemahaman Umum',
    question_text:
      'Kalimat "Peningkatan literasi digital membantu siswa menyaring informasi valid sebelum menyebarkannya." semakna dengan kalimat...',
    options: {
      A: 'Siswa selalu menyebarkan informasi valid apabila mereka memakai media digital.',
      B: 'Kemampuan literasi digital yang meningkat membuat siswa lebih mampu memilah kebenaran informasi sebelum membagikan.',
      C: 'Informasi valid hanya dapat ditemukan oleh siswa yang memiliki perangkat digital mahal.',
      D: 'Penyebaran informasi oleh siswa menyebabkan literasi digital meningkat.',
      E: 'Sebelum menyaring informasi, siswa diwajibkan menyebarkannya terlebih dahulu.',
    },
    correct_option: 'B',
    explanation:
      'Opsi B memparafrasakan pelaku (siswa), sebab (literasi digital meningkat), dan akibat (menyaring/memilah kebenaran sebelum membagikan) secara akurat.',
  },
  {
    subtest: 'Pengetahuan & Pemahaman Umum',
    question_text:
      'Kata berimbuhan me-kan yang menyatakan makna "membuat jadi" terdapat pada kalimat...',
    options: {
      A: 'Adik membawakan ibu segelas air hangat.',
      B: 'Pelatih mendengarkan keluhan para atlet dengan saksama.',
      C: 'Siswa itu merapikan catatan kesalahannya sebelum tidur.',
      D: 'Paman mengirimkan paket buku latihan ke rumah.',
      E: 'Warga menyaksikan pertandingan final di lapangan.',
    },
    correct_option: 'C',
    explanation:
      '"Merapikan" bermakna kausatif yaitu membuat sesuatu menjadi rapi.',
  },

  // ============= 3. Pemahaman Bacaan & Menulis (5 soal) =============
  {
    subtest: 'Pemahaman Bacaan & Menulis',
    question_text:
      'Penulisan kalimat yang sesuai dengan kaidah EYD V adalah...',
    options: {
      A: 'Di karenakan jadwal berubah, sesi koding dipindahkan ke hari jumat.',
      B: 'Dikarenakan jadwal berubah, sesi koding di pindahkan ke hari Jumat.',
      C: 'Karena jadwal berubah, sesi koding dipindahkan ke hari Jumat.',
      D: 'Karena jadwal berubah; sesi koding di pindahkan ke hari Jumat.',
      E: 'Oleh karena jadwal berubah, maka sesi koding dipindahkan ke hari jumat.',
    },
    correct_option: 'C',
    explanation:
      'Kata "karena" baku (hindari "dikarenakan"), awalan "di-" pada "dipindahkan" ditulis serangkai, dan nama hari "Jumat" memakai huruf kapital.',
  },
  {
    subtest: 'Pemahaman Bacaan & Menulis',
    question_text:
      'Perbaikan kalimat tidak efektif "Agar supaya pemahaman konsep makin kuat, maka siswa harus rajin berlatih setiap hari." adalah...',
    options: {
      A: 'Agar pemahaman konsep makin kuat, siswa harus rajin berlatih setiap hari.',
      B: 'Supaya agar pemahaman konsep makin kuat, maka siswa harus rajin berlatih setiap hari.',
      C: 'Agar pemahaman konsep makin kuat, maka siswa harus rajin berlatih setiap hari.',
      D: 'Agar pemahaman konsep semakin kuat sekali, siswa harus rajin berlatih setiap hari.',
      E: 'Pemahaman konsep makin kuat, agar maka siswa harus rajin berlatih.',
    },
    correct_option: 'A',
    explanation:
      'Menghilangkan pleonasme "agar supaya" serta menghapus kata "maka" setelah anak kalimat keterangan tujuan agar struktur subjek-predikat jelas.',
  },
  {
    subtest: 'Pemahaman Bacaan & Menulis',
    question_text:
      'Penggunaan tanda koma yang TEPAT terdapat pada kalimat...',
    options: {
      A: 'Meskipun lelah, ia tetap menyelesaikan kuis malam sepuluh menit.',
      B: 'Ia tetap menyelesaikan kuis malam, meskipun ia merasa sangat lelah.',
      C: 'Rina membeli buku catatan, pensil, dan, penghapus.',
      D: 'Jika tidak ada halangan saya, akan berangkat pukul tujuh.',
      E: 'Oleh karena itu kita harus menjaga jam tidur.',
    },
    correct_option: 'A',
    explanation:
      'Anak kalimat yang mendahului induk kalimat ("Meskipun lelah, ...") wajib dipisahkan tanda koma.',
  },
  {
    subtest: 'Pemahaman Bacaan & Menulis',
    question_text:
      'Manakah kelompok kata baku seluruhnya sesuai KBBI?',
    options: {
      A: 'Analisa, sistem, aktivitas',
      B: 'Analisis, sistem, aktivitas',
      C: 'Analisis, sistim, aktifitas',
      D: 'Analisa, sistim, aktifitas',
      E: 'Analisis, sistem, aktifitas',
    },
    correct_option: 'B',
    explanation:
      'Bentuk baku dalam KBBI adalah analisis, sistem, dan aktivitas.',
  },
  {
    subtest: 'Pemahaman Bacaan & Menulis',
    question_text:
      'Kalimat rincian yang memenuhi kaidah kesejajaran (paralelisme) adalah...',
    options: {
      A: 'Langkah belajar efektif meliputi membaca ringkasan, mengerjakan soal, dan evaluasi kesalahan.',
      B: 'Langkah belajar efektif meliputi membaca ringkasan, mengerjakan soal, dan mengevaluasi kesalahan.',
      C: 'Langkah belajar efektif meliputi baca ringkasan, mengerjakan soal, dan evaluasi kesalahan.',
      D: 'Langkah belajar efektif meliputi pembacaan ringkasan, mengerjakan soal, dan dievaluasi.',
      E: 'Langkah belajar efektif meliputi membaca ringkasan, dikerjakan soalnya, dan evaluasi.',
    },
    correct_option: 'B',
    explanation:
      'Ketiga unsur menggunakan verba aktif berawalan me-: membaca, mengerjakan, dan mengevaluasi.',
  },

  // ============== 4. Pengetahuan Kuantitatif (5 soal) ==============
  {
    subtest: 'Pengetahuan Kuantitatif',
    question_text:
      'Harga sebuah jaket setelah mendapat diskon 20% adalah Rp240.000,00. Harga jaket sebelum diskon adalah...',
    options: {
      A: 'Rp260.000,00',
      B: 'Rp288.000,00',
      C: 'Rp290.000,00',
      D: 'Rp300.000,00',
      E: 'Rp320.000,00',
    },
    correct_option: 'D',
    explanation:
      '80% × harga awal = 240.000, sehingga harga awal = 240.000 / 0,8 = Rp300.000,00.',
  },
  {
    subtest: 'Pengetahuan Kuantitatif',
    question_text:
      'Diketahui f(x) = 3x - 5 dan g(x) = x + 4. Nilai (f ∘ g)(2) adalah...',
    options: {
      A: '5',
      B: '7',
      C: '10',
      D: '13',
      E: '15',
    },
    correct_option: 'D',
    explanation:
      'g(2) = 2 + 4 = 6. Kemudian f(g(2)) = f(6) = 3(6) - 5 = 18 - 5 = 13.',
  },
  {
    subtest: 'Pengetahuan Kuantitatif',
    question_text:
      'Rata-rata nilai 4 siswa adalah 75. Setelah seorang siswa baru bergabung, rata-ratanya menjadi 78. Nilai siswa baru tersebut adalah...',
    options: {
      A: '82',
      B: '85',
      C: '88',
      D: '90',
      E: '92',
    },
    correct_option: 'D',
    explanation:
      'Jumlah nilai 4 siswa = 4 × 75 = 300. Jumlah nilai 5 siswa = 5 × 78 = 390. Jadi nilai siswa baru = 390 - 300 = 90.',
  },
  {
    subtest: 'Pengetahuan Kuantitatif',
    question_text:
      'Jika 2x + 3y = 19 dan x - y = 2, maka nilai x + y adalah...',
    options: {
      A: '6',
      B: '7',
      C: '8',
      D: '9',
      E: '10',
    },
    correct_option: 'C',
    explanation:
      'Dari x = y + 2, substitusi ke 2(y + 2) + 3y = 19 -> 5y + 4 = 19 -> y = 3, sehingga x = 5. Maka x + y = 5 + 3 = 8.',
  },
  {
    subtest: 'Pengetahuan Kuantitatif',
    question_text:
      'Dalam sebuah kotak terdapat 4 bola merah dan 6 bola biru. Jika diambil 1 bola secara acak, peluang terambilnya bola merah adalah...',
    options: {
      A: '1/5',
      B: '2/5',
      C: '3/5',
      D: '2/3',
      E: '4/6',
    },
    correct_option: 'B',
    explanation:
      'Jumlah bola seluruhnya = 4 + 6 = 10. Peluang terambil merah = 4/10 = 2/5.',
  },

  // ============ 5. Literasi Ilmu Pengetahuan (5 soal) ============
  {
    subtest: 'Literasi Ilmu Pengetahuan',
    question_text:
      'Teks: "Penggunaan lampu LED di rumah tangga mengonsumsi daya 75% lebih rendah dibandingkan lampu pijar untuk tingkat kecerahan yang sama, sekaligus memiliki umur pakai hingga 15 kali lebih lama." Berdasarkan teks, alasan paling langsung peralihan ke lampu LED membantu efisiensi biaya listrik adalah...',
    options: {
      A: 'Lampu LED tidak menghasilkan cahaya sama sekali saat siang hari.',
      B: 'Konsumsi daya lampu LED jauh lebih kecil untuk menghasilkan kecerahan setara.',
      C: 'Lampu pijar dilarang beredar di seluruh negara.',
      D: 'Harga awal lampu LED selalu lebih murah daripada kabel rumah.',
      E: 'Lampu LED mampu menghasilkan listrik cadangan sendiri.',
    },
    correct_option: 'B',
    explanation:
      'Teks secara eksplisit menyebut lampu LED memakai daya 75% lebih rendah untuk kecerahan yang sama.',
  },
  {
    subtest: 'Literasi Ilmu Pengetahuan',
    question_text:
      'Teks: "Di desa pesisir, penanaman kembali hutan bakau selama lima tahun berhasil menurunkan tinggi abrasi tahunan dari 1,8 meter menjadi 0,4 meter serta meningkatkan hasil tangkapan kepiting nelayan." Simpulan yang tepat dari bacaan tersebut adalah...',
    options: {
      A: 'Hutan bakau hanya bermanfaat bagi nelayan kepiting.',
      B: 'Rehabilitasi bakau memberi dampak ekologis sekaligus ekonomi bagi warga pesisir.',
      C: 'Abrasi di seluruh Indonesia berhenti total setelah lima tahun.',
      D: 'Penanaman bakau menggantikan seluruh pekerjaan petani daratan.',
      E: 'Tinggi abrasi meningkat setelah tahun kelima.',
    },
    correct_option: 'B',
    explanation:
      'Penurunan abrasi merupakan dampak ekologis, sementara naiknya hasil tangkapan kepiting nelayan mencerminkan manfaat ekonomi.',
  },
  {
    subtest: 'Literasi Ilmu Pengetahuan',
    question_text:
      'Teks: "Dalam uji coba pupuk organik pada tiga petak sawah identik, petak A diberi dosis 1 ton/ha (hasil 5,2 ton), petak B dosis 2 ton/ha (hasil 6,1 ton), dan petak C tanpa pupuk (hasil 4,4 ton)." Variabel kontrol pada percobaan tersebut adalah...',
    options: {
      A: 'Dosis pupuk organik yang berbeda-beda',
      B: 'Jumlah hasil panen tiap petak',
      C: 'Kondisi tiga petak sawah yang dibuat identik',
      D: 'Penggunaan petak A dibandingkan petak B',
      E: 'Selisih berat panen 1,7 ton',
    },
    correct_option: 'C',
    explanation:
      'Variabel kontrol adalah faktor yang dijaga sama di semua perlakuan—dalam teks disebutkan ketiga petak sawah identik.',
  },
  {
    subtest: 'Literasi Ilmu Pengetahuan',
    question_text:
      'Teks: "Kenaikan suku bunga acuan cenderung membuat biaya pinjaman usaha lebih mahal, sehingga perusahaan menunda ekspansi baru sementara minat menabung masyarakat meningkat." Dampak jangka pendek yang paling sesuai dengan teks adalah...',
    options: {
      A: 'Perusahaan mempercepat pembangunan pabrik baru secara besar-besaran.',
      B: 'Masyarakat menarik seluruh tabungannya untuk meminjam uang.',
      C: 'Aktivitas ekspansi usaha melambat karena biaya pinjaman naik.',
      D: 'Suku bunga acuan turun otomatis saat perusahaan menunda ekspansi.',
      E: 'Tidak ada hubungan antara bunga pinjaman dan keputusan bisnis.',
    },
    correct_option: 'C',
    explanation:
      'Teks menyatakan biaya pinjaman mahal membuat perusahaan menunda ekspansi baru.',
  },
  {
    subtest: 'Literasi Ilmu Pengetahuan',
    question_text:
      'Teks: "Tidur kurang dari 6 jam selama beberapa hari berturut-turut menurunkan kemampuan konsolidasi memori jangka panjang di hipokampus, meskipun siswa merasa sudah membaca materi berulang kali." Saran belajar yang paling didukung teks adalah...',
    options: {
      A: 'Mengganti seluruh waktu tidur dengan membaca catatan semalam suntuk.',
      B: 'Menjaga kecukupan jam tidur agar proses penguatan memori berjalan optimal.',
      C: 'Menghentikan kegiatan membaca materi sama sekali.',
      D: 'Belajar hanya satu menit sehari sebelum ujian.',
      E: 'Mengabaikan jadwal istirahat saat mendekati lomba.',
    },
    correct_option: 'B',
    explanation:
      'Karena kurang tidur mengganggu konsolidasi memori di hipokampus, menjaga tidur yang cukup mendukung penyerapan materi.',
  },

  // ============= 6. Literasi Bahasa Inggris (5 soal) =============
  {
    subtest: 'Literasi Bahasa Inggris',
    question_text:
      'Passage: "Spaced repetition works by reviewing difficult concepts at gradually increasing intervals—such as 1, 3, and 7 days—right before the brain is about to forget them. Unlike cramming, this method strengthens long-term retention with less total study time." What is the main idea of the passage?',
    options: {
      A: 'Cramming is the fastest way to prepare for every exam.',
      B: 'Spaced repetition improves long-term memory efficiently through timed reviews.',
      C: 'Students should only study once every seven days.',
      D: 'Forgetting is impossible when using digital flashcards.',
      E: 'Long-term retention requires studying ten hours every night.',
    },
    correct_option: 'B',
    explanation:
      'The passage explains how spaced repetition uses increasing intervals to build stronger long-term retention more efficiently than cramming.',
  },
  {
    subtest: 'Literasi Bahasa Inggris',
    question_text:
      'Passage: "Although many beginners assume that writing more code makes them better programmers, senior engineers emphasize reading existing codebases and debugging thoughtfully." The word "emphasize" in the sentence is closest in meaning to...',
    options: {
      A: 'ignore',
      B: 'highlight',
      C: 'delay',
      D: 'replace',
      E: 'question',
    },
    correct_option: 'B',
    explanation:
      '"Emphasize" means to stress or highlight the importance of something.',
  },
  {
    subtest: 'Literasi Bahasa Inggris',
    question_text:
      'Passage: "Urban parks not only lower neighborhood temperatures during heatwaves, they also provide accessible spaces where residents can exercise without gym fees." What can be inferred about residents living near urban parks?',
    options: {
      A: 'They are required to pay monthly park membership fees.',
      B: 'They experience hotter street temperatures than industrial zones.',
      C: 'They have free opportunities for physical activity close to home.',
      D: 'They never visit indoor fitness centers.',
      E: 'They only visit parks during winter months.',
    },
    correct_option: 'C',
    explanation:
      'Since urban parks offer accessible spaces to exercise without gym fees, nearby residents gain free opportunities for physical activity.',
  },
  {
    subtest: 'Literasi Bahasa Inggris',
    question_text:
      'Passage: "When students track their mistakes in a dedicated notebook, they notice recurring patterns. This awareness allows them to focus on weak areas instead of repeating topics they already master." What does the word "them" refer to?',
    options: {
      A: 'mistakes',
      B: 'patterns',
      C: 'notebooks',
      D: 'students',
      E: 'topics',
    },
    correct_option: 'D',
    explanation:
      '"Allows them to focus on weak areas" refers back to "students" who track their mistakes.',
  },
  {
    subtest: 'Literasi Bahasa Inggris',
    question_text:
      'Passage: "While artificial intelligence tools can quickly generate practice questions, educators warn that automated items still require careful verification for accuracy and fairness." What is the author’s tone toward AI-generated practice questions?',
    options: {
      A: 'Overly enthusiastic and uncritical',
      B: 'Hostile and completely dismissive',
      C: 'Balanced and cautious',
      D: 'Humorous and sarcastic',
      E: 'Indifferent and confused',
    },
    correct_option: 'C',
    explanation:
      'The author acknowledges a benefit ("quickly generate") while noting a limitation ("require careful verification"), showing a balanced and cautious tone.',
  },

  // ============== 7. Penalaran Matematika (5 soal) ==============
  {
    subtest: 'Penalaran Matematika',
    question_text:
      'Bima menargetkan belajar UTBK 60 menit di pagi hari dan 45 menit di sesi kedua. Karena ingin bermain gim selama 60 menit di pagi hari, ia memindahkan sisa waktu yang tidak muat ke esok hari dengan aturan maksimal tambahan 60 menit per hari. Berapa menit maksimal waktu pengganti yang boleh ditambahkan ke hari esok?',
    options: {
      A: '30 menit',
      B: '45 menit',
      C: '60 menit',
      D: '75 menit',
      E: '105 menit',
    },
    correct_option: 'C',
    explanation:
      'Aturan eksplisit membatasi tambahan maksimal adalah 60 menit per hari.',
  },
  {
    subtest: 'Penalaran Matematika',
    question_text:
      'Sebuah pompa A dapat mengisi penuh bak air dalam 3 jam, sedangkan pompa B membutuhkan 6 jam. Jika kedua pompa dinyalakan bersamaan, berapa lama waktu yang dibutuhkan untuk mengisi penuh bak air tersebut?',
    options: {
      A: '1,5 jam',
      B: '2 jam',
      C: '2,5 jam',
      D: '4 jam',
      E: '4,5 jam',
    },
    correct_option: 'B',
    explanation:
      'Laju gabungan = 1/3 + 1/6 = 3/6 = 1/2 bak per jam. Maka waktu penuh = 2 jam.',
  },
  {
    subtest: 'Penalaran Matematika',
    question_text:
      'Sebuah kolam renang berbentuk balok berukuran panjang 10 m, lebar 4 m, dan kedalaman 1,5 m akan diisi air setinggi 80% dari kapasitas penuhnya. Volume air yang dibutuhkan adalah...',
    options: {
      A: '36 m³',
      B: '42 m³',
      C: '48 m³',
      D: '54 m³',
      E: '60 m³',
    },
    correct_option: 'C',
    explanation:
      'Kapasitas penuh = 10 × 4 × 1,5 = 60 m³. 80% dari 60 m³ = 0,8 × 60 = 48 m³.',
  },
  {
    subtest: 'Penalaran Matematika',
    question_text:
      'Jadwal lari rutin diadakan setiap 4 hari sekali, sedangkan latihan kekuatan setiap 6 hari sekali. Jika hari Senin keduanya dilakukan bersamaan, pada hari apa keduanya akan jatuh bersamaan lagi untuk pertama kalinya?',
    options: {
      A: 'Kamis',
      B: 'Jumat',
      C: 'Sabtu',
      D: 'Minggu',
      E: 'Selasa',
    },
    correct_option: 'C',
    explanation:
      'KPK dari 4 dan 6 adalah 12 hari. 12 hari setelah Senin = 12 mod 7 = 5 hari setelah Senin, yaitu hari Sabtu.',
  },
  {
    subtest: 'Penalaran Matematika',
    question_text:
      'Jarak rumah ke tempat tryout adalah 18 km. Jika Raka berangkat pukul 07.45 WIB dengan kecepatan rata-rata 36 km/jam, pukul berapa Raka tiba di lokasi?',
    options: {
      A: '08.05 WIB',
      B: '08.15 WIB',
      C: '08.20 WIB',
      D: '08.30 WIB',
      E: '08.45 WIB',
    },
    correct_option: 'B',
    explanation:
      'Waktu tempuh = jarak / kecepatan = 18 / 36 = 0,5 jam = 30 menit. 07.45 + 30 menit = 08.15 WIB.',
  },
];
