import { ConfigSoal, ItemSoal } from './types';

/**
 * BANK SOAL CONTOH INFORMATIKA SMP (25 Soal)
 * Format sesuai standar CONFIG agar mudah diganti dengan bank soal apa pun.
 */
export const SOAL_INFORMATIKA_SMP: ConfigSoal = {
  soal: [
    {
      q: 'Komponen utama komputer yang bertugas mengeksekusi instruksi dan mengolah data disebut...',
      opsi: ['RAM', 'CPU (Processor)', 'Hard Disk', 'Monitor'],
      jawaban: 1,
      pembahasan:
        'CPU (Central Processing Unit) adalah otak komputer yang menjalankan instruksi program dan memproses data.',
    },
    {
      q: 'Manakah yang termasuk perangkat lunak (software) sistem operasi?',
      opsi: [
        'Microsoft Word',
        'Google Chrome',
        'Linux Ubuntu',
        'Adobe Photoshop',
      ],
      jawaban: 2,
      pembahasan:
        'Linux Ubuntu adalah sistem operasi, sedangkan Word, Chrome, dan Photoshop adalah perangkat lunak aplikasi.',
    },
    {
      q: 'Dalam sistem bilangan biner, angka desimal 10 ditulis sebagai...',
      opsi: ['1010', '1100', '1001', '0110'],
      jawaban: 0,
      pembahasan:
        '10 dalam biner adalah (1×8) + (0×4) + (1×2) + (0×1) = 1010.',
    },
    {
      q: '1 Byte dalam penyimpanan data digital terdiri atas berapa bit?',
      opsi: ['4 bit', '8 bit', '16 bit', '32 bit'],
      jawaban: 1,
      pembahasan:
        'Satu Byte selalu sama dengan 8 bit (kombinasi delapan angka 0 atau 1).',
    },
    {
      q: 'Memecah masalah besar menjadi bagian-bagian kecil agar mudah diselesaikan dalam berpikir komputasional disebut...',
      opsi: ['Abstraksi', 'Algoritma', 'Dekomposisi', 'Pengenalan Pola'],
      jawaban: 2,
      pembahasan:
        'Dekomposisi adalah teknik memecah masalah kompleks menjadi sub-masalah yang lebih kecil dan terkelola.',
    },
    {
      q: 'Simbol belah ketupat (diamond) pada diagram alir (flowchart) digunakan untuk menyatakan...',
      opsi: [
        'Proses perhitungan',
        'Awal atau akhir program',
        'Input dan output data',
        'Percabangan atau keputusan (Ya/Tidak)',
      ],
      jawaban: 3,
      pembahasan:
        'Bentuk belah ketupat menandakan kondisi keputusan/percabangan yang menghasilkan cabang Ya/Tidak.',
    },
    {
      q: 'Perangkat jaringan yang berfungsi menghubungkan beberapa jaringan berbeda dan menentukan rute paket data ke internet adalah...',
      opsi: ['Router', 'Printer', 'Scanner', 'Flashdisk'],
      jawaban: 0,
      pembahasan:
        'Router meneruskan paket data antarjaringan komputer dan mengarahkannya menuju tujuan di internet.',
    },
    {
      q: 'Ciri-ciri kata sandi (password) yang kuat untuk keamanan akun digital adalah...',
      opsi: [
        'Menggunakan tanggal lahir agar mudah diingat',
        'Memakai kata "123456" atau "password"',
        'Gabungan huruf besar, kecil, angka, dan simbol minimal 8 karakter',
        'Sama untuk semua akun media sosial',
      ],
      jawaban: 2,
      pembahasan:
        'Kombinasi huruf besar, huruf kecil, angka, dan simbol sepanjang minimal 8 karakter jauh lebih sulit ditebak atau diretas.',
    },
    {
      q: 'Upaya penipuan melalui pesan atau situs palsu untuk mencuri data pribadi dan kata sandi disebut...',
      opsi: ['Coding', 'Phishing', 'Streaming', 'Backup'],
      jawaban: 1,
      pembahasan:
        'Phishing adalah teknik rekayasa sosial yang menyamar sebagai pihak tepercaya untuk mencuri informasi sensitif.',
    },
    {
      q: 'Di aplikasi pengolah angka (spreadsheet), rumus yang benar untuk menghitung rata-rata sel A1 sampai A5 adalah...',
      opsi: [
        '=SUM(A1:A5)',
        '=COUNT(A1:A5)',
        '=AVERAGE(A1:A5)',
        '=MAX(A1:A5)',
      ],
      jawaban: 2,
      pembahasan:
        'Fungsi AVERAGE menghitung nilai rata-rata, sedangkan SUM menjumlahkan dan MAX mencari nilai tertinggi.',
    },
    {
      q: 'Media penyimpanan berikut yang bersifat sementara (data hilang saat komputer dimatikan) adalah...',
      opsi: ['SSD', 'RAM', 'Kartu SD', 'Hard Disk'],
      jawaban: 1,
      pembahasan:
        'RAM (Random Access Memory) bersifat volatile, artinya datanya hanya tersimpan selama aliran listrik menyala.',
    },
    {
      q: 'Protokol yang membuat alamat situs web terenkripsi dan lebih aman saat bertukar data di browser adalah...',
      opsi: ['HTTP', 'FTP', 'HTTPS', 'SMTP'],
      jawaban: 2,
      pembahasan:
        'HTTPS (Hypertext Transfer Protocol Secure) mengenkripsi komunikasi antara browser dan server.',
    },
    {
      q: 'Langkah-langkah logis yang disusun secara berurutan dan jelas untuk menyelesaikan suatu masalah disebut...',
      opsi: ['Algoritma', 'Hardware', 'Jaringan', 'Peramban'],
      jawaban: 0,
      pembahasan:
        'Algoritma adalah urutan langkah terstruktur dan terbatas untuk menyelesaikan suatu persoalan.',
    },
    {
      q: 'Perangkat keras yang termasuk alat masukan (input device) adalah...',
      opsi: [
        'Proyektor dan Speaker',
        'Keyboard dan Mouse',
        'Monitor dan Printer',
        'Plotter dan Headphone',
      ],
      jawaban: 1,
      pembahasan:
        'Keyboard dan mouse memasukkan perintah/data ke komputer, sedangkan monitor, speaker, dan printer adalah alat keluaran.',
    },
    {
      q: 'Saat menemukan informasi sensasional di internet, sikap literasi digital yang paling tepat sebelum membagikannya adalah...',
      opsi: [
        'Langsung meneruskan ke grup agar cepat viral',
        'Mempercayai judulnya saja tanpa membaca isi',
        'Memeriksa kebenaran sumber dan fakta terlebih dahulu',
        'Menyalin ulang tanpa menyebut sumbernya',
      ],
      jawaban: 2,
      pembahasan:
        'Memverifikasi sumber, tanggal, dan fakta berita membantu mencegah penyebaran hoaks di ruang digital.',
    },
    {
      q: 'Dalam berpikir komputasional, menyaring detail yang tidak penting agar fokus pada inti persoalan disebut...',
      opsi: ['Abstraksi', 'Dekomposisi', 'Simulasi', 'Kompilasi'],
      jawaban: 0,
      pembahasan:
        'Abstraksi adalah proses memilih informasi penting dan mengabaikan detail yang tidak relevan.',
    },
    {
      q: 'Bilangan biner 1101 jika diubah ke sistem desimal bernilai...',
      opsi: ['11', '12', '13', '15'],
      jawaban: 2,
      pembahasan:
        '(1×8) + (1×4) + (0×2) + (1×1) = 8 + 4 + 0 + 1 = 13.',
    },
    {
      q: 'Rumus di spreadsheet untuk menjumlahkan seluruh angka pada rentang sel B2 sampai B8 adalah...',
      opsi: [
        '=SUM(B2:B8)',
        '=MIN(B2:B8)',
        '=LEN(B2:B8)',
        '=COUNTIF(B2:B8)',
      ],
      jawaban: 0,
      pembahasan:
        'Fungsi SUM digunakan untuk menjumlahkan nilai numerik dalam suatu rentang sel.',
    },
    {
      q: 'Ekstensi file yang umum digunakan untuk dokumen pengolah kata modern adalah...',
      opsi: ['.mp3', '.docx', '.png', '.exe'],
      jawaban: 1,
      pembahasan:
        '.docx adalah format dokumen teks Microsoft Word, sedangkan .mp3 audio, .png gambar, dan .exe aplikasi.',
    },
    {
      q: 'Satuan ukuran penyimpanan data yang paling besar di antara pilihan berikut adalah...',
      opsi: ['Megabyte (MB)', 'Kilobyte (KB)', 'Terabyte (TB)', 'Gigabyte (GB)'],
      jawaban: 2,
      pembahasan:
        'Urutan dari kecil ke besar: Byte < KB < MB < GB < TB (1 TB sekitar 1.024 GB).',
    },
    {
      q: 'Simbol persegi panjang pada diagram alir (flowchart) melambangkan...',
      opsi: [
        'Proses atau pengolahan data',
        'Mulai dan selesai',
        'Keputusan bercabang',
        'Penghubung halaman',
      ],
      jawaban: 0,
      pembahasan:
        'Persegi panjang menyatakan langkah proses atau perhitungan yang dijalankan program.',
    },
    {
      q: 'Fungsi fitur "Two-Factor Authentication" (2FA) pada akun media sosial atau surel adalah...',
      opsi: [
        'Mempercepat koneksi Wi-Fi',
        'Menambah lapisan keamanan dengan kode verifikasi kedua',
        'Menggandakan ukuran penyimpanan cloud',
        'Menghapus riwayat peramban otomatis',
      ],
      jawaban: 1,
      pembahasan:
        '2FA melindungi akun dengan verifikasi tambahan (seperti kode OTP) selain kata sandi.',
    },
    {
      q: 'Contoh perangkat lunak peramban web (web browser) adalah...',
      opsi: [
        'Mozilla Firefox',
        'LibreOffice Calc',
        'Windows Defender',
        'CorelDRAW',
      ],
      jawaban: 0,
      pembahasan:
        'Mozilla Firefox adalah peramban web untuk mengakses dan menjelajahi halaman internet.',
    },
    {
      q: 'Dalam pemrograman visual seperti Scratch, blok perulangan "repeat 10" digunakan untuk...',
      opsi: [
        'Menghentikan program langsung',
        'Menjalankan aksi di dalamnya sebanyak 10 kali',
        'Mengubah warna latar belakang',
        'Menghapus variabel skor',
      ],
      jawaban: 1,
      pembahasan:
        'Blok repeat (loop) mengulang perintah di dalamnya sesuai jumlah hitungan yang ditentukan.',
    },
    {
      q: 'Jejak data yang tertinggal saat seseorang beraktivitas di internet disebut...',
      opsi: ['Jejak digital', 'Algoritma biner', 'Cache prosesor', 'Gerbang logika'],
      jawaban: 0,
      pembahasan:
        'Jejak digital (digital footprint) mencakup riwayat unggahan, komentar, dan aktivitas online yang tersimpan di internet.',
    },
  ],
};

/**
 * Pengelola antrean soal acak tanpa pengulangan dalam satu siklus bank soal.
 */
export class PengelolaBankSoal {
  private sumber: ItemSoal[] = [];
  private antrean: ItemSoal[] = [];

  constructor(config: ConfigSoal) {
    this.aturBankSoal(config);
  }

  public aturBankSoal(config: ConfigSoal): void {
    const daftar = Array.isArray(config?.soal) ? config.soal : [];
    const valid = daftar.filter(
      (item) =>
        item &&
        typeof item.q === 'string' &&
        Array.isArray(item.opsi) &&
        item.opsi.length >= 2 &&
        typeof item.jawaban === 'number' &&
        item.jawaban >= 0 &&
        item.jawaban < item.opsi.length
    );
    this.sumber = valid.length > 0 ? [...valid] : [...SOAL_INFORMATIKA_SMP.soal];
    this.resetDanAcak();
  }

  public resetDanAcak(): void {
    this.antrean = [...this.sumber];
    // Acak Fisher-Yates
    for (let i = this.antrean.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.antrean[i], this.antrean[j]] = [this.antrean[j], this.antrean[i]];
    }
  }

  /**
   * Mengambil 1 soal berikutnya. Jika bank soal habis, otomatis diacak ulang.
   */
  public ambilBerikutnya(): ItemSoal | null {
    if (this.sumber.length === 0) return null;
    if (this.antrean.length === 0) {
      this.resetDanAcak();
    }
    return this.antrean.pop() ?? null;
  }
}
