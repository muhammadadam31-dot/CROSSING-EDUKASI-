/**
 * Titik masuk utama modul PlatformerGame untuk integrasi ke aplikasi atau platform lain.
 *
 * Contoh penggunaan:
 *   import { PlatformerGame, CONFIG } from './game';
 *   PlatformerGame.mulai(bankSoalKustom ?? CONFIG, elemenWadah, (hasil) => {
 *     console.log(hasil.skor, hasil.benar, hasil.salah, hasil.koin);
 *   });
 */
export { CONFIG, PlatformerGame } from './PlatformerGame';
export { SOAL_INFORMATIKA_SMP } from './soal';
export type {
  CallbackSelesaiGame,
  ConfigSoal,
  HasilGame,
  ItemSoal,
  RiwayatSalah,
  StatusGame,
  TipeZona,
} from './types';
