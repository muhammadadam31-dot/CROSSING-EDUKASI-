import { SOAL_INFORMATIKA_SMP } from './soal';
import { ConfigSoal } from './types';

/**
 * KONFIGURASI UTAMA GAME & BANK SOAL
 * Objek CONFIG berada di bagian paling atas agar bank soal apa pun
 * dapat disuntikkan atau diganti dengan mudah.
 */
export const CONFIG: ConfigSoal = {
  soal: SOAL_INFORMATIKA_SMP.soal,
};

/**
 * Konstanta fisika dan visual global untuk engine platformer.
 */
export const KONSTANTA_GAME = {
  /** Tinggi viewport logis kamera (dunia bisa lebih tinggi untuk eksplorasi naik-turun) */
  TINGGI_DUNIA_DASAR: 640,

  /** Warna garis tepi kartun konsisten */
  WARNA_OUTLINE: '#1F2A44',
  TEBAL_OUTLINE: 3,

  /** Fisika karakter */
  GRAVITASI: 1980,
  KECEPATAN_JALAN: 325,
  AKSELERASI_TANAH: 2500,
  AKSELERASI_UDARA: 1700,
  GESEKAN_TANAH: 2300,
  KECEPATAN_LOMPAT: -775,
  /** Pemotongan kecepatan vertikal saat tombol lompat dilepas lebih awal */
  POTONG_LOMPAT_FAKTOR: 0.48,
  KECEPATAN_JATUH_MAKS: 1080,
  KECEPATAN_PANTUL_INJAK: -495,

  /** Kenyamanan kontrol lompat */
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.13,

  /** Aturan nyawa & damage */
  NYAWA_MAKSIMAL: 3,
  DURASI_KEBAL: 1.5,
  HITSTOP_RINGAN: 0.055,

  /** Skor & bonus soal */
  SKOR_KOIN: 10,
  SKOR_MUSUH: 50,
  SKOR_CHECKPOINT: 50,
  SKOR_PETI_BENAR: 100,
  SKOR_GERBANG_BENAR: 75,
  SKOR_BOS_SERANG: 120,
  SKOR_BOS_KALAH: 350,
  BONUS_KOIN_PETI: 5,
  SKOR_FINISH: 250,

  /** Palet Zona 1: Hutan Ceria */
  PALET_HUTAN: {
    langitAtas: '#6EC6FF',
    langitBawah: '#2F8FE8',
    langitMalamAtas: '#132145',
    langitMalamBawah: '#264275',
    rumputTerang: '#7BD34B',
    rumputDasar: '#58B93A',
    rumputGelap: '#3E9E2F',
    rumputHighlight: '#B2F276',
    tanahTerang: '#C98949',
    tanahDasar: '#B8763A',
    tanahGelap: '#7A4A22',
    kayuTerang: '#D4924F',
    kayuDasar: '#A96930',
    kayuGelap: '#734119',
  },
} as const;
