/**
 * Definisi tipe data utama untuk game platformer edukasi 2D.
 * Mendukung beragam jenis barang soal (tanpa label huruf A/B/C/D),
 * Zona Hutan, Zona Gua, Zona Kastil, serta pertarungan Bos Naga.
 */

export type StatusGame =
  | 'AWAL'
  | 'BERMAIN'
  | 'JEDA'
  | 'SOAL'
  | 'TRANSISI'
  | 'KALAH'
  | 'MENANG';

export type TipeZona = 'hutan' | 'gua' | 'kastil';

export type JenisBarangSoal =
  | 'peti'
  | 'bola_kristal'
  | 'lentera'
  | 'buku_mantra'
  | 'tuas_kuno'
  | 'gong_emas'
  | 'piala_permata';

export interface ItemSoal {
  /** Teks pertanyaan */
  q: string;
  /** Daftar 4 pilihan jawaban [A, B, C, D] */
  opsi: [string, string, string, string] | string[];
  /** Indeks jawaban benar (0..3) */
  jawaban: number;
  /** Penjelasan singkat setelah menjawab */
  pembahasan: string;
}

export interface ConfigSoal {
  soal: ItemSoal[];
}

export interface RiwayatSalah {
  soal: ItemSoal;
  jawabanPemain: number;
  konteks: string;
}

export interface HasilGame {
  benar: number;
  salah: number;
  koin: number;
  skor: number;
  waktuDetik: number;
  nyawaTersisa: number;
  riwayatSalah: RiwayatSalah[];
}

export type CallbackSelesaiGame = (hasil: HasilGame) => void;

export type CallbackHasilSoal = (
  benar: boolean,
  indeksPilihan: number
) => void;

export type PemanggilSoalFn = (
  soal: ItemSoal,
  konteksLabel: string,
  onSelesai: CallbackHasilSoal
) => void;

export interface PlatformData {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Jenis visual platform */
  jenis:
    | 'tanah'
    | 'melayang'
    | 'jembatan_tali'
    | 'batu'
    | 'batu_gua'
    | 'batu_kastil'
    | 'jembatan_kastil';
  /** Jika true, pemain bisa melompat dari bawah dan turun dengan Bawah + Lompat */
  tipis?: boolean;
}

export interface KoinData {
  id: string;
  x: number;
  y: number;
  diambil?: boolean;
  fase?: number;
}

export interface PetiSoalData {
  id: string;
  /** Bentuk visual barang yang memicu soal */
  jenisBarang: JenisBarangSoal;
  /** Nama barang yang ditampilkan pada pesan kunci & header soal */
  namaBarang: string;
  x: number;
  y: number;
  status: 'tertutup' | 'terbuka';
  /** ID objek soal lain yang harus diselesaikan lebih dulu */
  prasyaratId?: string;
  prasyaratLabel?: string;
  prasyaratTeks?: string;
  timerGetar: number;
  timerBuka: number;
}

export interface GerbangSoalData {
  id: string;
  namaGerbang: string;
  x: number;
  y: number;
  w: number;
  h: number;
  terbuka: boolean;
  prasyaratId?: string;
  prasyaratLabel?: string;
  prasyaratTeks?: string;
  progressBuka: number;
  cooldownSentuh: number;
}

export interface CheckpointData {
  id: string;
  namaPos: string;
  x: number;
  y: number;
  aktif: boolean;
  prasyaratId?: string;
  prasyaratLabel?: string;
  prasyaratTeks?: string;
  tinggiBendera: number;
  cooldownSentuh: number;
}

export interface MusuhPatroliData {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  batasKiri: number;
  batasKanan: number;
  kecepatan: number;
  arah: 1 | -1;
  hidup: boolean;
  timerGepeng: number;
  faseJalan: number;
}

export interface DuriData {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface KelelawarData {
  id: string;
  x: number;
  y: number;
  awalX: number;
  awalY: number;
  jarakX: number;
  amplitudoY: number;
  kecepatan: number;
  fase: number;
}

export interface KristalData {
  x: number;
  y: number;
  skala: number;
  warna: 'cyan' | 'ungu';
  terbalik?: boolean;
}

export interface JurangAirData {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  jenis: 'air' | 'lava';
}

export interface AirTerjunData {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DekorasiData {
  jenis:
    | 'pohon_besar'
    | 'pohon_kecil'
    | 'semak'
    | 'batu'
    | 'pakis'
    | 'bunga'
    | 'obor_kastil'
    | 'panji_kastil';
  x: number;
  y: number;
  skala?: number;
}

export interface PapanLokasi {
  x: number;
  y: number;
  teks: string;
}

export interface FinishData {
  x: number;
  y: number;
  lebarLantai: number;
  /** Jika diisi ('gua' atau 'kastil'), menyentuh area akhir akan berpindah zona */
  tujuanZona?: TipeZona;
}

export interface BosNagaData {
  x: number;
  y: number;
  arenaMulaiX: number;
  lantaiY: number;
  hp: number;
  maxHp: number;
  aktif: boolean;
  dikalahkan: boolean;
  kristalX: number;
  kristalY: number;
  kristalPosisiAlternatifX: [number, number];
  timerTerkena: number;
  timerSerang: number;
  cooldownApi: number;
  cooldownSentuh: number;
}

export interface BolaApiData {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface LevelData {
  id: string;
  namaLabel: string;
  zona: TipeZona;
  lebarDunia: number;
  tinggiDunia: number;
  batasJatuh: number;
  titikStart: { x: number; y: number };
  papanStart: PapanLokasi;
  finish: FinishData;
  bosNaga?: BosNagaData;
  platform: PlatformData[];
  koin: KoinData[];
  peti: PetiSoalData[];
  gerbang: GerbangSoalData[];
  musuh: MusuhPatroliData[];
  checkpoint: CheckpointData[];
  duri: DuriData[];
  kelelawar: KelelawarData[];
  kristal: KristalData[];
  jurangAir: JurangAirData[];
  airTerjun: AirTerjunData[];
  dekorasi: DekorasiData[];
}

export interface PemainState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  arah: 1 | -1;
  diTanah: boolean;
  sedangMenunduk: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  menahanLompat: boolean;
  abaikanPlatformTipisTimer: number;
  kebalTimer: number;
  skalaX: number;
  skalaY: number;
  faseGerak: number;
  waktuDiam: number;
  diPlatformTipis: boolean;
}

export interface Partikel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ukuran: number;
  warna: string;
  outline?: boolean;
  sisaHidup: number;
  umurTotal: number;
  bentuk: 'lingkaran' | 'bintang' | 'konfeti' | 'debu';
  rotasi: number;
  kecepatanRotasi: number;
  gravitasi: number;
}

export interface InputState {
  kiri: boolean;
  kanan: boolean;
  lompatTahan: boolean;
  lompatBaruDitekan: boolean;
  bawah: boolean;
}

export interface HudSnapshot {
  status: StatusGame;
  zona: TipeZona;
  nyawa: number;
  nyawaMaks: number;
  koin: number;
  totalKoin: number;
  skor: number;
  benar: number;
  salah: number;
  soalSelesaiZona: number;
  totalSoalZona: number;
  bosHp: number;
  bosMaxHp: number;
  bosTampil: boolean;
  namaLevel: string;
  waktuDetik: number;
  modeGelap: boolean;
  suaraAktif: boolean;
  layarPenuh: boolean;
  tampilPetunjuk: boolean;
  denyutNyawaKey: number;
  goyangKoinKey: number;
  bisaUlangCheckpoint: boolean;
  pesanInfo: string | null;
  pesanInfoKey: number;
  riwayatSalah: RiwayatSalah[];
}
