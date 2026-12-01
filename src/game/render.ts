import { KONSTANTA_GAME } from './config';
import {
  AirTerjunData,
  BolaApiData,
  BosNagaData,
  CheckpointData,
  DekorasiData,
  DuriData,
  FinishData,
  GerbangSoalData,
  JurangAirData,
  KelelawarData,
  KoinData,
  KristalData,
  LevelData,
  MusuhPatroliData,
  PapanLokasi,
  Partikel,
  PemainState,
  PetiSoalData,
  PlatformData,
} from './types';

const OUTLINE = KONSTANTA_GAME.WARNA_OUTLINE;
const TEBAL = KONSTANTA_GAME.TEBAL_OUTLINE;
const PALET = KONSTANTA_GAME.PALET_HUTAN;

function pathKotakBulat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

let cacheBayanganKontak: HTMLCanvasElement | null = null;

function ambilCacheBayanganKontak(): HTMLCanvasElement {
  if (cacheBayanganKontak) return cacheBayanganKontak;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const cctx = c.getContext('2d')!;
  const grad = cctx.createRadialGradient(64, 32, 0, 64, 32, 62);
  grad.addColorStop(0, 'rgba(12, 20, 40, 1)');
  grad.addColorStop(0.65, 'rgba(12, 20, 40, 0.55)');
  grad.addColorStop(1, 'rgba(12, 20, 40, 0)');
  cctx.fillStyle = grad;
  cctx.beginPath();
  cctx.ellipse(64, 32, 62, 30, 0, 0, Math.PI * 2);
  cctx.fill();
  cacheBayanganKontak = c;
  return c;
}

function gambarBayanganKontak(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  opasitas = 0.22
): void {
  if (opasitas <= 0.01 || rx <= 1 || ry <= 0.5) return;
  const sprite = ambilCacheBayanganKontak();
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opasitas));
  ctx.drawImage(sprite, cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();
}

interface CacheSprite {
  canvas: HTMLCanvasElement;
  offsetX: number;
  offsetY: number;
}

export interface InfoKunciRender {
  terpenuhi: Set<string>;
  semuaSoalZonaSelesai: boolean;
}

/**
 * Renderer 2D Kartun 2.5D dengan offscreen caching.
 * Mendukung Zona Hutan, Gua, dan Kastil dengan optimasi cache sprite untuk HP.
 */
export class RendererGame {
  private cachePlatform = new Map<string, CacheSprite>();
  private cacheDekorasi = new Map<string, CacheSprite>();
  private cacheDuri = new Map<string, CacheSprite>();
  private cacheLangit = new Map<string, HTMLCanvasElement>();
  private cachePapanStart: CacheSprite | null = null;
  private cachePapanFinish: CacheSprite | null = null;
  private cachePetiEmas: CacheSprite | null = null;
  private cacheKoin: HTMLCanvasElement | null = null;
  private cacheGlowKoin: HTMLCanvasElement | null = null;
  private cachePintuZona = new Map<string, CacheSprite>();
  private bintangMalam: Array<{ x: number; y: number; r: number; fase: number }> =
    [];

  constructor() {
    for (let i = 0; i < 48; i++) {
      this.bintangMalam.push({
        x: (i * 193) % 1500,
        y: 26 + ((i * 89) % 280),
        r: 1.4 + (i % 3) * 0.7,
        fase: i * 0.7,
      });
    }
  }

  public bersihkanCache(): void {
    this.cachePlatform.clear();
    this.cacheDekorasi.clear();
    this.cacheDuri.clear();
    this.cacheLangit.clear();
    this.cachePapanStart = null;
    this.cachePapanFinish = null;
    this.cachePetiEmas = null;
    this.cacheKoin = null;
    this.cacheGlowKoin = null;
    this.cachePintuZona.clear();
  }

  private ambilCacheLangit(
    kunci: string,
    tinggi: number,
    warnaStop: Array<[number, string]>
  ): HTMLCanvasElement {
    const ada = this.cacheLangit.get(kunci);
    if (ada) return ada;
    const h = Math.max(16, Math.round(tinggi));
    const { canvas, ctx } = this.buatOffscreen(4, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    for (const [pos, warna] of warnaStop) {
      grad.addColorStop(pos, warna);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, h);
    this.cacheLangit.set(kunci, canvas);
    return canvas;
  }

  private buatOffscreen(
    w: number,
    h: number
  ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    const ctx = c.getContext('2d')!;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return { canvas: c, ctx };
  }

  private cariPermukaanDiBawah(
    level: LevelData,
    cx: number,
    kakiY: number
  ): number | null {
    let terdekat: number | null = null;
    for (const p of level.platform) {
      if (cx >= p.x + 4 && cx <= p.x + p.w - 4 && p.y >= kakiY - 6) {
        if (terdekat === null || p.y < terdekat) {
          terdekat = p.y;
        }
      }
    }
    return terdekat;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    lebarLayar: number,
    tinggiLayar: number,
    dpr: number,
    level: LevelData,
    pemain: PemainState,
    partikel: Partikel[],
    bolaApi: BolaApiData[],
    kameraX: number,
    kameraY: number,
    waktuAnim: number,
    modeGelap: boolean,
    shakeX: number,
    shakeY: number,
    reducedMotion: boolean,
    infoKunci: InfoKunciRender,
    transisiOpasitas = 0
  ): void {
    const tinggiViewport = KONSTANTA_GAME.TINGGI_DUNIA_DASAR;
    const skala = tinggiLayar / tinggiViewport;
    const lebarLogis = lebarLayar / skala;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.scale(skala, skala);

    // 1. Latar Belakang sesuai Zona
    if (level.zona === 'gua') {
      this.gambarLatarGua(
        ctx,
        lebarLogis,
        tinggiViewport,
        kameraX,
        kameraY,
        waktuAnim,
        modeGelap,
        reducedMotion
      );
    } else if (level.zona === 'kastil') {
      this.gambarLatarKastil(
        ctx,
        lebarLogis,
        tinggiViewport,
        kameraX,
        kameraY,
        waktuAnim,
        modeGelap,
        reducedMotion
      );
    } else {
      this.gambarLatarHutan(
        ctx,
        lebarLogis,
        tinggiViewport,
        kameraX,
        kameraY,
        waktuAnim,
        modeGelap,
        reducedMotion
      );
    }

    ctx.save();
    ctx.translate(-kameraX + shakeX, -kameraY + shakeY);

    // 2. Air terjun (Hutan)
    for (const at of level.airTerjun) {
      if (at.x + at.w < kameraX - 80 || at.x > kameraX + lebarLogis + 80) {
        continue;
      }
      this.gambarAirTerjun(ctx, at, waktuAnim, modeGelap);
    }

    // 3. Kristal Gua berpendar di belakang / tepi platform
    for (let i = 0; i < level.kristal.length; i++) {
      const kr = level.kristal[i];
      if (kr.x < kameraX - 100 || kr.x > kameraX + lebarLogis + 100) continue;
      this.gambarKristal(ctx, kr, i, waktuAnim, reducedMotion);
    }

    // 4. Dekorasi belakang (termasuk obor & panji kastil)
    for (const dek of level.dekorasi) {
      if (dek.jenis === 'pakis') continue;
      if (dek.x < kameraX - 240 || dek.x > kameraX + lebarLogis + 240) continue;
      if (dek.jenis === 'obor_kastil' || dek.jenis === 'panji_kastil') {
        this.gambarDekorasiKastil(ctx, dek, waktuAnim, reducedMotion);
      } else {
        this.gambarDekorasi(ctx, dek, modeGelap);
      }
    }

    // 5. Air sungai / Kolam Lava
    for (const air of level.jurangAir) {
      if (air.x + air.w < kameraX - 60 || air.x > kameraX + lebarLogis + 60) {
        continue;
      }
      if (air.jenis === 'lava') {
        this.gambarLava(ctx, air, waktuAnim, reducedMotion);
      } else {
        this.gambarAirSungai(ctx, air, waktuAnim, modeGelap);
      }
    }

    // 6. Platform
    for (const plat of level.platform) {
      if (
        plat.x + plat.w < kameraX - 80 ||
        plat.x > kameraX + lebarLogis + 80 ||
        plat.y + plat.h < kameraY - 80 ||
        plat.y > kameraY + tinggiViewport + 80
      ) {
        continue;
      }
      this.gambarPlatform(ctx, plat);
    }

    // 7. Duri (Gua)
    for (const d of level.duri) {
      if (d.x + d.w < kameraX - 60 || d.x > kameraX + lebarLogis + 60) continue;
      this.gambarDuri(ctx, d);
    }

    // 8. Gerbang Soal
    for (const gb of level.gerbang) {
      if (gb.x + gb.w < kameraX - 100 || gb.x > kameraX + lebarLogis + 100) {
        continue;
      }
      const terkunciPrasyarat = Boolean(
        gb.prasyaratId && !infoKunci.terpenuhi.has(gb.prasyaratId)
      );
      this.gambarGerbangSoal(
        ctx,
        gb,
        waktuAnim,
        reducedMotion,
        terkunciPrasyarat
      );
    }

    // 9. Papan START, Checkpoint, dan FINISH / Pintu Gua
    this.gambarPapanStart(ctx, level.papanStart);
    for (const cp of level.checkpoint) {
      if (cp.x < kameraX - 120 || cp.x > kameraX + lebarLogis + 120) continue;
      const terkunciPrasyarat = Boolean(
        cp.prasyaratId && !infoKunci.terpenuhi.has(cp.prasyaratId)
      );
      this.gambarCheckpoint(
        ctx,
        cp,
        waktuAnim,
        reducedMotion,
        terkunciPrasyarat
      );
    }

    if (level.finish.tujuanZona === 'gua' || level.finish.tujuanZona === 'kastil') {
      this.gambarPintuZona(
        ctx,
        level.finish,
        level.finish.tujuanZona,
        waktuAnim,
        reducedMotion,
        infoKunci.semuaSoalZonaSelesai
      );
    } else {
      const bosSelesai = !level.bosNaga || level.bosNaga.dikalahkan;
      this.gambarFinishArea(
        ctx,
        level.finish,
        waktuAnim,
        reducedMotion,
        infoKunci.semuaSoalZonaSelesai && bosSelesai
      );
    }

    // 10. Barang Soal Beragam
    for (const peti of level.peti) {
      if (peti.x < kameraX - 100 || peti.x > kameraX + lebarLogis + 100) {
        continue;
      }
      const terkunciPrasyarat = Boolean(
        peti.prasyaratId && !infoKunci.terpenuhi.has(peti.prasyaratId)
      );
      this.gambarBarangSoal(
        ctx,
        peti,
        waktuAnim,
        reducedMotion,
        terkunciPrasyarat
      );
    }

    // 11. Koin
    for (const koin of level.koin) {
      if (koin.diambil) continue;
      if (
        koin.x < kameraX - 60 ||
        koin.x > kameraX + lebarLogis + 60 ||
        koin.y < kameraY - 60 ||
        koin.y > kameraY + tinggiViewport + 60
      ) {
        continue;
      }
      const permukaan = this.cariPermukaanDiBawah(level, koin.x, koin.y);
      this.gambarKoin(ctx, koin, waktuAnim, permukaan, reducedMotion);
    }

    // 12. Musuh patroli & Kelelawar
    for (const m of level.musuh) {
      if (!m.hidup && m.timerGepeng <= 0) continue;
      if (m.x + m.w < kameraX - 80 || m.x > kameraX + lebarLogis + 80) continue;
      this.gambarMusuhPatroli(ctx, m);
    }
    for (const kel of level.kelelawar) {
      if (kel.x < kameraX - 80 || kel.x > kameraX + lebarLogis + 80) continue;
      const permukaan = this.cariPermukaanDiBawah(level, kel.x, kel.y);
      this.gambarKelelawar(ctx, kel, waktuAnim, permukaan);
    }

    // 12b. Bos Naga & Bola Api (Zona Kastil)
    if (level.bosNaga) {
      this.gambarBosNaga(
        ctx,
        level.bosNaga,
        waktuAnim,
        reducedMotion,
        infoKunci.semuaSoalZonaSelesai
      );
    }
    for (const api of bolaApi) {
      this.gambarBolaApi(ctx, api, waktuAnim);
    }

    // 13. Pemain
    this.gambarPemain(ctx, level, pemain, waktuAnim);

    // 14. Partikel
    this.gambarPartikel(ctx, partikel);

    // 15. Foreground Pakis Hutan
    for (const dek of level.dekorasi) {
      if (dek.jenis !== 'pakis') continue;
      if (dek.x < kameraX - 240 || dek.x > kameraX + lebarLogis + 240) continue;
      this.gambarDekorasi(ctx, dek, modeGelap);
    }

    ctx.restore();

    // Vignette lembut di sekitar pemain untuk Zona Gua (tetap terang agar jelas di HP)
    if (level.zona === 'gua') {
      const pxLayar = pemain.x + pemain.w / 2 - kameraX;
      const pyLayar = pemain.y + pemain.h / 2 - kameraY;
      const vig = ctx.createRadialGradient(
        pxLayar,
        pyLayar,
        140,
        pxLayar,
        pyLayar,
        Math.max(lebarLogis, tinggiViewport) * 0.88
      );
      vig.addColorStop(0, 'rgba(10, 6, 22, 0)');
      vig.addColorStop(0.65, 'rgba(10, 6, 22, 0.16)');
      vig.addColorStop(1, 'rgba(8, 4, 18, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, lebarLogis, tinggiViewport);
    }

    if (modeGelap) {
      ctx.fillStyle = 'rgba(13, 24, 54, 0.16)';
      ctx.fillRect(0, 0, lebarLogis, tinggiViewport);
    }

    // Efek transisi iris/fade antar zona
    if (transisiOpasitas > 0.01) {
      ctx.fillStyle = `rgba(13, 18, 36, ${Math.min(1, transisiOpasitas)})`;
      ctx.fillRect(0, 0, lebarLogis, tinggiViewport);
    }

    ctx.restore();
  }

  /**
   * Latar Zona Gua ungu-gelap bergradasi dengan stalaktit parallax di langit-langit.
   */
  private gambarLatarGua(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    tinggi: number,
    kameraX: number,
    kameraY: number,
    waktu: number,
    modeGelap: boolean,
    reducedMotion: boolean
  ): void {
    const langitStrip = this.ambilCacheLangit(
      `gua-${modeGelap ? 'm' : 's'}-${tinggi}`,
      tinggi,
      modeGelap
        ? [
            [0, '#080512'],
            [0.55, '#160B2E'],
            [1, '#241246'],
          ]
        : [
            [0, '#0E091E'],
            [0.55, '#21113F'],
            [1, '#351B5C'],
          ]
    );
    ctx.drawImage(langitStrip, 0, 0, lebar, tinggi);

    const offsetY = (kameraY - 220) * 0.18;

    // Pilar gua jauh (parallax lambat)
    ctx.save();
    ctx.fillStyle = 'rgba(20, 10, 38, 0.55)';
    const jarakPilar = 320;
    const geserPilar = kameraX * 0.22;
    const mulaiPilar = -jarakPilar - (geserPilar % jarakPilar);
    for (let x = mulaiPilar; x < lebar + jarakPilar; x += jarakPilar) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 56, 0);
      ctx.quadraticCurveTo(x + 42, tinggi * 0.5, x + 64, tinggi);
      ctx.lineTo(x - 10, tinggi);
      ctx.quadraticCurveTo(x + 14, tinggi * 0.5, x, 0);
      ctx.fill();
    }
    ctx.restore();

    // Stalaktit di langit-langit (2 lapis parallax)
    const gambarStalaktit = (
      geser: number,
      warna: string,
      jarak: number,
      tinggiDasar: number
    ) => {
      const mulai = -jarak - (geser % jarak);
      ctx.save();
      ctx.fillStyle = warna;
      ctx.beginPath();
      ctx.moveTo(mulai, -40);
      let idx = 0;
      for (let x = mulai; x < lebar + jarak * 2; x += jarak) {
        const panjang = tinggiDasar + ((idx * 29) % 58) - offsetY * 0.25;
        ctx.lineTo(x + jarak * 0.5, Math.max(24, panjang));
        ctx.lineTo(x + jarak, 16);
        idx++;
      }
      ctx.lineTo(lebar + jarak * 2, -40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    gambarStalaktit(kameraX * 0.28, '#1A0E33', 130, 82);
    gambarStalaktit(kameraX * 0.48, '#28154C', 175, 104);

    // Debu bercahaya magis melayang lembut di gua
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 211 - kameraX * 0.35 + 3000) % (lebar + 40)) - 20;
      const sy =
        ((i * 97 + (reducedMotion ? 0 : waktu * 14)) % (tinggi + 40)) - 20;
      const alpha = reducedMotion
        ? 0.35
        : 0.2 + 0.35 * Math.abs(Math.sin(waktu * 2 + i));
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(103, 232, 249, ${alpha})`
          : `rgba(192, 132, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Latar Zona Kastil senja dramatis dengan siluet menara benteng & panji parallax.
   */
  private gambarLatarKastil(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    tinggi: number,
    kameraX: number,
    kameraY: number,
    waktu: number,
    modeGelap: boolean,
    reducedMotion: boolean
  ): void {
    const langitStrip = this.ambilCacheLangit(
      `kastil-${modeGelap ? 'm' : 's'}-${tinggi}`,
      tinggi,
      modeGelap
        ? [
            [0, '#130D2B'],
            [0.55, '#2A184D'],
            [1, '#4C1D4B'],
          ]
        : [
            [0, '#3C1E63'],
            [0.48, '#A9386B'],
            [0.82, '#EA6A47'],
            [1, '#FBBF49'],
          ]
    );
    ctx.drawImage(langitStrip, 0, 0, lebar, tinggi);

    const offsetY = (kameraY - 220) * 0.18;

    // Matahari senja besar atau bulan malam
    const sunX = lebar * 0.72;
    const sunY = 145 - offsetY * 0.35;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 14, sunX, sunY, 145);
    sunGlow.addColorStop(
      0,
      modeGelap ? 'rgba(226, 232, 240, 0.45)' : 'rgba(254, 240, 138, 0.72)'
    );
    sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = modeGelap ? '#E2E8F0' : '#FDE047';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();

    // Siluet benteng & menara kastil jauh (parallax lambat)
    const geserBenteng = kameraX * 0.2;
    const jarakMenara = 290;
    const mulai = -jarakMenara - (geserBenteng % jarakMenara);
    ctx.save();
    ctx.fillStyle = modeGelap ? '#1B1136' : '#4C2454';
    const dasarBenteng = 435 - offsetY * 0.55;
    ctx.fillRect(0, dasarBenteng, lebar, tinggi - dasarBenteng + 60);
    for (let x = mulai; x < lebar + jarakMenara; x += jarakMenara) {
      // Menara runcing
      ctx.fillRect(x + 28, dasarBenteng - 125, 76, 135);
      ctx.beginPath();
      ctx.moveTo(x + 18, dasarBenteng - 122);
      ctx.lineTo(x + 66, dasarBenteng - 188);
      ctx.lineTo(x + 114, dasarBenteng - 122);
      ctx.closePath();
      ctx.fill();

      // Gigi benteng (battlements)
      for (let bx = x + 115; bx < x + jarakMenara - 10; bx += 34) {
        ctx.fillRect(bx, dasarBenteng - 26, 20, 28);
      }
    }

    // Lapis kedua tembok kastil dekat
    const geserDekat = kameraX * 0.38;
    const jarakDekat = 360;
    const mulaiDekat = -jarakDekat - (geserDekat % jarakDekat);
    ctx.fillStyle = modeGelap ? '#140B29' : '#351742';
    const dasarDekat = 515 - offsetY * 0.78;
    ctx.fillRect(0, dasarDekat, lebar, tinggi - dasarDekat + 60);
    for (let x = mulaiDekat; x < lebar + jarakDekat; x += jarakDekat) {
      ctx.fillRect(x + 165, dasarDekat - 88, 92, 92);
      for (let bx = x; bx < x + jarakDekat; bx += 38) {
        ctx.fillRect(bx, dasarDekat - 20, 22, 22);
      }
    }

    // Bara api melayang lembut di udara senja
    for (let i = 0; i < 18; i++) {
      const ex = ((i * 197 - kameraX * 0.45 + 3200) % (lebar + 40)) - 20;
      const ey =
        tinggi -
        (((i * 83 + (reducedMotion ? 0 : waktu * 28)) % (tinggi + 30)) - 15);
      const alpha = reducedMotion
        ? 0.4
        : 0.25 + 0.45 * Math.abs(Math.sin(waktu * 3 + i));
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private gambarKristal(
    ctx: CanvasRenderingContext2D,
    kr: KristalData,
    indeks: number,
    waktu: number,
    reducedMotion: boolean
  ): void {
    const s = kr.skala;
    const kilau = reducedMotion
      ? 0.85
      : 0.7 + 0.3 * Math.sin(waktu * 3.2 + indeks * 1.4);
    const warnaGlow =
      kr.warna === 'cyan'
        ? `rgba(34, 211, 238, ${0.42 * kilau})`
        : `rgba(192, 132, 252, ${0.42 * kilau})`;

    ctx.save();
    ctx.translate(kr.x, kr.y);
    if (kr.terbalik) {
      ctx.scale(1, -1);
    }

    // Radial glow kristal
    const glow = ctx.createRadialGradient(0, -24 * s, 4, 0, -24 * s, 54 * s);
    glow.addColorStop(0, warnaGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -24 * s, 54 * s, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(-16 * s, -48 * s, 16 * s, 0);
    if (kr.warna === 'cyan') {
      grad.addColorStop(0, '#A5F3FC');
      grad.addColorStop(0.55, '#22D3EE');
      grad.addColorStop(1, '#0284C7');
    } else {
      grad.addColorStop(0, '#F3E8FF');
      grad.addColorStop(0.55, '#C084FC');
      grad.addColorStop(1, '#7E22CE');
    }

    // 3 bilah kristal
    const bilah = [
      { dx: -11 * s, h: 30 * s, w: 9 * s, rot: -0.22 },
      { dx: 11 * s, h: 28 * s, w: 9 * s, rot: 0.24 },
      { dx: 0, h: 46 * s, w: 12 * s, rot: 0 },
    ];
    for (const b of bilah) {
      ctx.save();
      ctx.translate(b.dx, 0);
      ctx.rotate(b.rot);
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, 0);
      ctx.lineTo(-b.w * 0.45, -b.h * 0.72);
      ctx.lineTo(0, -b.h);
      ctx.lineTo(b.w * 0.45, -b.h * 0.72);
      ctx.lineTo(b.w / 2, 0);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Highlight sisi kiri kristal
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.3, -4);
      ctx.lineTo(-b.w * 0.25, -b.h * 0.65);
      ctx.lineTo(0, -b.h * 0.85);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private gambarDuri(ctx: CanvasRenderingContext2D, d: DuriData): void {
    const key = `${d.w}_${d.h}`;
    let cached = this.cacheDuri.get(key);
    if (!cached) {
      const pad = 8;
      const { canvas, ctx: c } = this.buatOffscreen(d.w + pad * 2, d.h + pad * 2);
      const jumlah = Math.max(3, Math.round(d.w / 20));
      const lebarSatu = d.w / jumlah;

      // Alas batu kecil di bawah duri
      pathKotakBulat(c, pad, pad + d.h - 7, d.w, 8, 3);
      c.fillStyle = '#475569';
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = OUTLINE;
      c.stroke();

      for (let i = 0; i < jumlah; i++) {
        const sx = pad + i * lebarSatu;
        const puncakX = sx + lebarSatu / 2;
        const puncakY = pad;
        const dasarY = pad + d.h - 5;

        // Sisi kiri terang
        c.beginPath();
        c.moveTo(sx + 1, dasarY);
        c.lineTo(puncakX, puncakY);
        c.lineTo(puncakX, dasarY);
        c.closePath();
        c.fillStyle = '#E2E8F0';
        c.fill();

        // Sisi kanan gelap
        c.beginPath();
        c.moveTo(puncakX, puncakY);
        c.lineTo(sx + lebarSatu - 1, dasarY);
        c.lineTo(puncakX, dasarY);
        c.closePath();
        c.fillStyle = '#94A3B8';
        c.fill();

        // Outline segitiga
        c.beginPath();
        c.moveTo(sx + 1, dasarY);
        c.lineTo(puncakX, puncakY);
        c.lineTo(sx + lebarSatu - 1, dasarY);
        c.closePath();
        c.lineWidth = TEBAL;
        c.strokeStyle = OUTLINE;
        c.stroke();
      }
      cached = { canvas, offsetX: pad, offsetY: pad };
      this.cacheDuri.set(key, cached);
    }

    ctx.drawImage(cached.canvas, d.x - cached.offsetX, d.y - cached.offsetY);
  }

  private gambarLava(
    ctx: CanvasRenderingContext2D,
    lava: JurangAirData,
    waktu: number,
    reducedMotion: boolean
  ): void {
    ctx.save();
    // Glow panas jingga di atas permukaan lava
    const glow = ctx.createLinearGradient(0, lava.y - 38, 0, lava.y + 18);
    glow.addColorStop(0, 'rgba(255, 115, 29, 0)');
    glow.addColorStop(1, 'rgba(255, 130, 35, 0.42)');
    ctx.fillStyle = glow;
    ctx.fillRect(lava.x, lava.y - 38, lava.w, 56);

    const grad = ctx.createLinearGradient(0, lava.y, 0, lava.y + lava.h);
    grad.addColorStop(0, '#FFE45E');
    grad.addColorStop(0.28, '#FF7A18');
    grad.addColorStop(1, '#B91C1C');

    ctx.beginPath();
    ctx.moveTo(lava.x, lava.y + lava.h);
    ctx.lineTo(lava.x, lava.y + 5);
    const step = 28;
    for (let wx = 0; wx <= lava.w; wx += step) {
      const wy =
        lava.y +
        (reducedMotion ? 0 : Math.sin(waktu * 3.4 + wx * 0.06) * 4);
      ctx.lineTo(lava.x + wx, wy);
    }
    ctx.lineTo(lava.x + lava.w, lava.y + lava.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Garis terang di permukaan bergelombang
    ctx.strokeStyle = '#FFF3B0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let wx = 0; wx <= lava.w; wx += step) {
      const wy =
        lava.y +
        (reducedMotion ? 0 : Math.sin(waktu * 3.4 + wx * 0.06) * 4);
      if (wx === 0) ctx.moveTo(lava.x + wx, wy);
      else ctx.lineTo(lava.x + wx, wy);
    }
    ctx.stroke();

    // Gelembung lava muncul & pecah
    if (!reducedMotion) {
      const jumlahGelembung = Math.max(2, Math.floor(lava.w / 95));
      for (let i = 0; i < jumlahGelembung; i++) {
        const siklus = (waktu * 0.8 + i * 0.43) % 1;
        const bx = lava.x + 36 + i * 95;
        const by = lava.y + 10 - Math.sin(siklus * Math.PI) * 18;
        const r = 4 + siklus * 5;
        ctx.fillStyle = '#FFE45E';
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#C2410C';
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private gambarKelelawar(
    ctx: CanvasRenderingContext2D,
    kel: KelelawarData,
    waktu: number,
    permukaanY: number | null
  ): void {
    if (permukaanY !== null) {
      const jarak = Math.max(0, permukaanY - kel.y);
      const faktor = Math.max(0.22, 1 - jarak / 320);
      gambarBayanganKontak(
        ctx,
        kel.x,
        permukaanY,
        18 * faktor,
        5 * faktor,
        0.2 * faktor
      );
    }

    const kepak = Math.sin(waktu * 13 + kel.fase) * 0.55;
    ctx.save();
    ctx.translate(kel.x, kel.y);

    // Sayap ungu kiri & kanan
    for (const sisi of [-1, 1]) {
      ctx.save();
      ctx.scale(sisi, 1);
      ctx.rotate(kepak);
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.quadraticCurveTo(22, -18, 32, -4);
      ctx.quadraticCurveTo(24, 6, 17, 4);
      ctx.quadraticCurveTo(12, 8, 6, 5);
      ctx.closePath();
      ctx.fillStyle = '#8B5CF6';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.restore();
    }

    // Telinga runcing
    for (const ex of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -8);
      ctx.lineTo(ex, -19);
      ctx.lineTo(ex + 4, -8);
      ctx.closePath();
      ctx.fillStyle = '#3B235A';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    // Badan gelap bulat
    const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
    grad.addColorStop(0, '#5B3986');
    grad.addColorStop(1, '#2D1947');
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Mata merah/putih menyala
    for (const mx of [-5, 5]) {
      ctx.fillStyle = '#FF4D6D';
      ctx.beginPath();
      ctx.arc(mx, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(mx - 0.8, -2.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private gambarLatarHutan(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    tinggi: number,
    kameraX: number,
    kameraY: number,
    waktu: number,
    modeGelap: boolean,
    reducedMotion: boolean
  ): void {
    const langitStrip = this.ambilCacheLangit(
      `hutan-${modeGelap ? 'm' : 's'}-${tinggi}`,
      tinggi,
      modeGelap
        ? [
            [0, PALET.langitMalamAtas],
            [0.65, PALET.langitMalamBawah],
            [1, '#2D558B'],
          ]
        : [
            [0, PALET.langitAtas],
            [0.68, '#54B4F9'],
            [1, PALET.langitBawah],
          ]
    );
    ctx.drawImage(langitStrip, 0, 0, lebar, tinggi);

    const offsetY = (kameraY - 220) * 0.22;

    const cxCahaya = 135;
    const cyCahaya = 96 - offsetY * 0.35;
    const glowMatahari = ctx.createRadialGradient(
      cxCahaya,
      cyCahaya,
      12,
      cxCahaya,
      cyCahaya,
      130
    );
    if (modeGelap) {
      glowMatahari.addColorStop(0, 'rgba(220, 238, 255, 0.45)');
      glowMatahari.addColorStop(1, 'rgba(220, 238, 255, 0)');
      ctx.fillStyle = glowMatahari;
      ctx.beginPath();
      ctx.arc(cxCahaya, cyCahaya, 130, 0, Math.PI * 2);
      ctx.fill();

      for (const b of this.bintangMalam) {
        const bx = ((b.x - kameraX * 0.04 + 2800) % (lebar + 80)) - 40;
        const alpha = reducedMotion
          ? 0.65
          : 0.35 + 0.5 * Math.abs(Math.sin(waktu * 1.8 + b.fase));
        ctx.fillStyle = `rgba(255, 252, 220, ${alpha})`;
        ctx.beginPath();
        ctx.arc(bx, b.y - offsetY * 0.2, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#FFF7D6';
      ctx.beginPath();
      ctx.arc(cxCahaya, cyCahaya, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALET.langitMalamAtas;
      ctx.beginPath();
      ctx.arc(cxCahaya + 12, cyCahaya - 8, 26, 0, Math.PI * 2);
      ctx.fill();
    } else {
      glowMatahari.addColorStop(0, 'rgba(255, 249, 196, 0.72)');
      glowMatahari.addColorStop(0.5, 'rgba(255, 241, 140, 0.25)');
      glowMatahari.addColorStop(1, 'rgba(255, 241, 140, 0)');
      ctx.fillStyle = glowMatahari;
      ctx.beginPath();
      ctx.arc(cxCahaya, cyCahaya, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFF4A8';
      ctx.beginPath();
      ctx.arc(cxCahaya, cyCahaya, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    const driftAwan = reducedMotion ? 0 : waktu * 12;
    this.gambarLapisAwan(
      ctx,
      lebar,
      kameraX * 0.12 + driftAwan,
      92 - offsetY * 0.45,
      0.85,
      modeGelap ? 0.28 : 0.72
    );
    this.gambarLapisAwan(
      ctx,
      lebar,
      kameraX * 0.2 + driftAwan * 1.35 + 210,
      155 - offsetY * 0.55,
      1.05,
      modeGelap ? 0.35 : 0.88
    );

    this.gambarPegunungan(
      ctx,
      lebar,
      tinggi,
      kameraX * 0.18,
      modeGelap ? '#233D6E' : '#65B5EE',
      modeGelap ? '#1D335D' : '#53A6E3',
      385 - offsetY * 0.65
    );

    this.gambarLapisPohonLatar(
      ctx,
      lebar,
      tinggi,
      kameraX * 0.32,
      modeGelap ? '#1E465E' : '#4BA79C',
      modeGelap ? '#17384D' : '#3E8E85',
      455 - offsetY * 0.8,
      115
    );

    this.gambarLapisPohonLatar(
      ctx,
      lebar,
      tinggi,
      kameraX * 0.5,
      modeGelap ? '#235B4C' : '#52B45E',
      modeGelap ? '#1A473B' : '#3E9B4B',
      505 - offsetY,
      92
    );
  }

  private gambarLapisAwan(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    geser: number,
    dasarY: number,
    skala: number,
    opasitas: number
  ): void {
    const jarak = 380 * skala;
    const mulai = -jarak + ((-(geser % jarak) - jarak) % jarak);
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${opasitas})`;
    for (let x = mulai; x < lebar + jarak; x += jarak) {
      const yOffset = Math.sin(x * 0.01) * 14;
      const y = dasarY + yOffset;
      ctx.beginPath();
      ctx.arc(x, y, 24 * skala, 0, Math.PI * 2);
      ctx.arc(x + 26 * skala, y - 10 * skala, 30 * skala, 0, Math.PI * 2);
      ctx.arc(x + 58 * skala, y - 4 * skala, 25 * skala, 0, Math.PI * 2);
      ctx.arc(x + 76 * skala, y + 6 * skala, 18 * skala, 0, Math.PI * 2);
      ctx.arc(x - 18 * skala, y + 8 * skala, 17 * skala, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private gambarPegunungan(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    tinggi: number,
    geser: number,
    warnaTerang: string,
    warnaGelap: string,
    puncakY: number
  ): void {
    const lebarBukit = 420;
    const mulai = -lebarBukit - (geser % lebarBukit);
    const grad = ctx.createLinearGradient(0, puncakY - 60, 0, tinggi);
    grad.addColorStop(0, warnaTerang);
    grad.addColorStop(1, warnaGelap);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(mulai, tinggi + 180);
    let idx = 0;
    for (let x = mulai; x < lebar + lebarBukit * 2; x += lebarBukit) {
      const tinggiPuncak = idx % 2 === 0 ? puncakY : puncakY + 42;
      ctx.quadraticCurveTo(
        x + lebarBukit * 0.5,
        tinggiPuncak - 95,
        x + lebarBukit,
        puncakY + 65
      );
      idx++;
    }
    ctx.lineTo(lebar + lebarBukit * 2, tinggi + 180);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private gambarLapisPohonLatar(
    ctx: CanvasRenderingContext2D,
    lebar: number,
    tinggi: number,
    geser: number,
    warnaAtas: string,
    warnaBawah: string,
    dasarY: number,
    jarakPohon: number
  ): void {
    const mulai = -jarakPohon * 2 - (geser % (jarakPohon * 2));
    const grad = ctx.createLinearGradient(0, dasarY - 90, 0, tinggi + 120);
    grad.addColorStop(0, warnaAtas);
    grad.addColorStop(1, warnaBawah);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(mulai - 50, tinggi + 180);
    let idx = 0;
    for (let x = mulai; x < lebar + jarakPohon * 2; x += jarakPohon) {
      const r = 48 + ((idx * 17) % 24);
      const cy = dasarY - 32 - ((idx * 13) % 26);
      ctx.arc(x, cy, r, Math.PI, 0, false);
      idx++;
    }
    ctx.lineTo(lebar + jarakPohon * 3, tinggi + 180);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private gambarPlatform(
    ctx: CanvasRenderingContext2D,
    plat: PlatformData
  ): void {
    let cached = this.cachePlatform.get(plat.id);
    if (!cached) {
      cached = this.buatCachePlatform(plat);
      this.cachePlatform.set(plat.id, cached);
    }
    ctx.drawImage(
      cached.canvas,
      plat.x - cached.offsetX,
      plat.y - cached.offsetY
    );
  }

  private buatCachePlatform(plat: PlatformData): CacheSprite {
    const pad = 18;
    const { canvas, ctx } = this.buatOffscreen(
      plat.w + pad * 2,
      plat.h + pad * 2
    );
    const ox = pad;
    const oy = pad;

    if (
      plat.jenis === 'melayang' ||
      plat.jenis === 'jembatan_tali' ||
      plat.jenis === 'jembatan_kastil' ||
      plat.jenis === 'batu' ||
      plat.jenis === 'batu_gua' ||
      plat.jenis === 'batu_kastil'
    ) {
      ctx.save();
      ctx.shadowColor = 'rgba(10, 16, 36, 0.34)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = 'rgba(10, 16, 36, 0.24)';
      pathKotakBulat(ctx, ox + 2, oy + 4, plat.w - 4, plat.h - 2, 12);
      ctx.fill();
      ctx.restore();
    }

    if (plat.jenis === 'jembatan_tali' || plat.jenis === 'jembatan_kastil') {
      this.gambarJembatanTaliKeKonteks(
        ctx,
        ox,
        oy,
        plat.w,
        plat.h,
        plat.jenis === 'jembatan_kastil'
      );
      return { canvas, offsetX: pad, offsetY: pad };
    }

    if (
      plat.jenis === 'batu' ||
      plat.jenis === 'batu_gua' ||
      plat.jenis === 'batu_kastil'
    ) {
      const gua = plat.jenis === 'batu_gua';
      const kastil = plat.jenis === 'batu_kastil';
      const gradBatu = ctx.createLinearGradient(
        ox,
        oy,
        ox + plat.w * 0.35,
        oy + plat.h
      );
      if (kastil) {
        gradBatu.addColorStop(0, '#8A7B9E');
        gradBatu.addColorStop(0.55, '#645478');
        gradBatu.addColorStop(1, '#433554');
      } else {
        gradBatu.addColorStop(0, gua ? '#7A6C99' : '#94A3B8');
        gradBatu.addColorStop(0.55, gua ? '#594C77' : '#64748B');
        gradBatu.addColorStop(1, gua ? '#3A2F54' : '#475569');
      }

      pathKotakBulat(ctx, ox, oy, plat.w, plat.h, 12);
      ctx.fillStyle = gradBatu;
      ctx.fill();

      ctx.save();
      pathKotakBulat(ctx, ox, oy, plat.w, plat.h, 12);
      ctx.clip();

      ctx.strokeStyle = gua || kastil
        ? 'rgba(24, 15, 42, 0.42)'
        : 'rgba(31, 42, 68, 0.28)';
      ctx.lineWidth = 2.4;
      for (let by = oy + 44; by < oy + plat.h; by += 48) {
        ctx.beginPath();
        ctx.moveTo(ox, by);
        ctx.lineTo(ox + plat.w, by);
        ctx.stroke();
      }
      for (let bx = ox + 48; bx < ox + plat.w; bx += 78) {
        ctx.beginPath();
        ctx.moveTo(bx, oy + 12);
        ctx.lineTo(bx - 10, oy + 32);
        ctx.lineTo(bx + 4, oy + 46);
        ctx.stroke();
      }

      ctx.fillStyle = kastil
        ? 'rgba(253, 224, 165, 0.34)'
        : gua
          ? 'rgba(209, 196, 245, 0.36)'
          : 'rgba(226, 232, 240, 0.45)';
      pathKotakBulat(ctx, ox + 6, oy + 4, Math.max(18, plat.w - 22), 7, 3.5);
      ctx.fill();

      if (!kastil) {
        const lumutJumlah = Math.max(1, Math.floor(plat.w / 140));
        for (let i = 0; i < lumutJumlah; i++) {
          const lx = ox + 14 + i * 140;
          const lw = Math.min(44, plat.w * 0.35);
          ctx.fillStyle = '#4ADE80';
          pathKotakBulat(ctx, lx, oy, lw, 9, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUTLINE;
          ctx.stroke();
        }
      } else {
        // Karpet/list merah tipis kerajaan di bagian atas platform lantai kastil
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(ox, oy, plat.w, 6);
      }
      ctx.restore();

      pathKotakBulat(ctx, ox, oy, plat.w, plat.h, 12);
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      return { canvas, offsetX: pad, offsetY: pad };
    }

    // Platform tanah Hutan
    const radius = plat.jenis === 'melayang' ? 14 : 12;
    const gradTanah = ctx.createLinearGradient(
      ox,
      oy,
      ox + plat.w * 0.25,
      oy + plat.h
    );
    gradTanah.addColorStop(0, PALET.tanahTerang);
    gradTanah.addColorStop(0.45, PALET.tanahDasar);
    gradTanah.addColorStop(1, PALET.tanahGelap);

    pathKotakBulat(ctx, ox, oy + 6, plat.w, plat.h - 6, radius);
    ctx.fillStyle = gradTanah;
    ctx.fill();

    ctx.save();
    pathKotakBulat(ctx, ox, oy + 6, plat.w, plat.h - 6, radius);
    ctx.clip();
    ctx.fillStyle = 'rgba(65, 32, 10, 0.24)';
    ctx.fillRect(ox + plat.w - 14, oy + 6, 14, plat.h);
    ctx.fillRect(ox, oy + plat.h - 14, plat.w, 14);

    const jumlahBatu = Math.max(2, Math.floor(plat.w / 62));
    for (let i = 0; i < jumlahBatu; i++) {
      const bx = ox + 24 + i * 62 + ((i * 19) % 18);
      const by = oy + 38 + ((i * 29) % Math.max(18, plat.h - 48));
      ctx.fillStyle = 'rgba(92, 52, 20, 0.35)';
      ctx.beginPath();
      ctx.ellipse(
        bx,
        by,
        10 + (i % 3) * 4,
        6 + (i % 2) * 3,
        0.15,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = 'rgba(232, 173, 114, 0.28)';
      ctx.beginPath();
      ctx.ellipse(bx - 2, by - 2, 5, 2.5, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    pathKotakBulat(ctx, ox, oy + 6, plat.w, plat.h - 6, radius);
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    const tinggiRumput = plat.jenis === 'melayang' ? 18 : 22;
    const gradRumput = ctx.createLinearGradient(
      ox,
      oy,
      ox,
      oy + tinggiRumput + 8
    );
    gradRumput.addColorStop(0, PALET.rumputTerang);
    gradRumput.addColorStop(0.6, PALET.rumputDasar);
    gradRumput.addColorStop(1, PALET.rumputGelap);

    ctx.beginPath();
    ctx.moveTo(ox + 10, oy);
    ctx.lineTo(ox + plat.w - 10, oy);
    ctx.quadraticCurveTo(ox + plat.w + 2, oy, ox + plat.w + 2, oy + 12);
    const langkah = 26;
    for (let wx = plat.w; wx > 0; wx -= langkah) {
      const x1 = ox + Math.max(0, wx - langkah / 2);
      const x2 = ox + Math.max(0, wx - langkah);
      const kedalaman = Math.round(wx / langkah) % 2 === 0 ? 7 : 3;
      ctx.quadraticCurveTo(
        x1,
        oy + tinggiRumput + kedalaman,
        x2,
        oy + tinggiRumput - 2
      );
    }
    ctx.quadraticCurveTo(ox - 2, oy, ox + 10, oy);
    ctx.closePath();

    ctx.fillStyle = gradRumput;
    ctx.fill();

    ctx.fillStyle = PALET.rumputHighlight;
    pathKotakBulat(ctx, ox + 8, oy + 3, Math.max(20, plat.w - 28), 6, 3);
    ctx.fill();

    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    return { canvas, offsetX: pad, offsetY: pad };
  }

  private gambarJembatanTaliKeKonteks(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    w: number,
    h: number,
    gayaKastil = false
  ): void {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ox + 10, oy - 16);
    ctx.quadraticCurveTo(ox + w / 2, oy + 4, ox + w - 10, oy - 16);
    ctx.stroke();

    ctx.strokeStyle = gayaKastil ? '#94A3B8' : '#E0AF67';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    for (const px of [ox + 6, ox + w - 16]) {
      pathKotakBulat(ctx, px, oy - 20, 10, 26, 4);
      ctx.fillStyle = gayaKastil ? '#64748B' : PALET.kayuDasar;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    const jumlahPapan = Math.max(3, Math.floor(w / 26));
    const lebarPapan = (w - (jumlahPapan - 1) * 3) / jumlahPapan;

    for (let i = 0; i < jumlahPapan; i++) {
      const bx = ox + i * (lebarPapan + 3);
      const lengkung =
        Math.sin((i / Math.max(1, jumlahPapan - 1)) * Math.PI) * 3;
      const by = oy + lengkung;

      const gradKayu = ctx.createLinearGradient(bx, by, bx, by + h - 4);
      gradKayu.addColorStop(0, gayaKastil ? '#9F6B46' : PALET.kayuTerang);
      gradKayu.addColorStop(0.55, gayaKastil ? '#74482A' : PALET.kayuDasar);
      gradKayu.addColorStop(1, gayaKastil ? '#4D2D18' : PALET.kayuGelap);

      pathKotakBulat(ctx, bx, by, lebarPapan, h - 5, 5);
      ctx.fillStyle = gradKayu;
      ctx.fill();

      ctx.fillStyle = gayaKastil ? '#C88D63' : '#F2C082';
      pathKotakBulat(
        ctx,
        bx + 3,
        by + 2.5,
        Math.max(4, lebarPapan - 9),
        3.5,
        2
      );
      ctx.fill();

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }
  }

  /**
   * Lencana gembok prasyarat berbasis nama barang/tujuan (tanpa huruf A/B/C/D).
   */
  private gambarLencanaKunci(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    labelTeks: string
  ): void {
    ctx.save();
    ctx.font = '900 11px Nunito, sans-serif';
    const teks = `🔒 ${labelTeks}`;
    const lebarTeks = ctx.measureText(teks).width;
    const w = Math.max(66, lebarTeks + 18);
    const h = 23;
    pathKotakBulat(ctx, cx - w / 2, cy - h / 2, w, h, 11.5);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#334155';
    ctx.fillText(teks, cx, cy + 0.5);
    ctx.restore();
  }

  /**
   * Menggambar beragam barang pemicu soal (Peti, Bola Kristal, Lentera, Buku, Tuas, Gong, Piala).
   */
  private gambarBarangSoal(
    ctx: CanvasRenderingContext2D,
    item: PetiSoalData,
    waktu: number,
    reducedMotion: boolean,
    terkunciPrasyarat: boolean
  ): void {
    const cx = item.x;
    const dasarY = item.y;
    const aktif = item.status === 'terbuka';
    gambarBayanganKontak(ctx, cx, dasarY, 24, 6, 0.24);

    if (!aktif && !terkunciPrasyarat) {
      const denyut = reducedMotion
        ? 1
        : 0.88 + Math.sin(waktu * 4.2 + cx) * 0.14;
      const glow = ctx.createRadialGradient(
        cx,
        dasarY - 26,
        4,
        cx,
        dasarY - 26,
        44 * denyut
      );
      glow.addColorStop(0, 'rgba(255, 224, 102, 0.52)');
      glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, dasarY - 26, 44 * denyut, 0, Math.PI * 2);
      ctx.fill();
    }

    const goyangSudut =
      item.timerGetar > 0
        ? Math.sin(item.timerGetar * 48) * 0.16
        : !aktif && !terkunciPrasyarat && !reducedMotion
          ? Math.sin(waktu * 3 + cx) * 0.035
          : 0;

    ctx.save();
    ctx.translate(cx, dasarY);
    ctx.rotate(goyangSudut);

    const jenis = item.jenisBarang;
    if (jenis === 'bola_kristal') {
      // Alas batu penyangga
      pathKotakBulat(ctx, -18, -16, 36, 16, 6);
      ctx.fillStyle = terkunciPrasyarat ? '#64748B' : '#7C6C99';
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Bola kristal bercahaya
      const cyBola = -34 + (aktif && !reducedMotion ? Math.sin(waktu * 4) * 3 : 0);
      const gradBola = ctx.createRadialGradient(-6, cyBola - 6, 3, 0, cyBola, 19);
      if (terkunciPrasyarat) {
        gradBola.addColorStop(0, '#E2E8F0');
        gradBola.addColorStop(1, '#64748B');
      } else if (aktif) {
        gradBola.addColorStop(0, '#E0F2FE');
        gradBola.addColorStop(0.55, '#38BDF8');
        gradBola.addColorStop(1, '#0284C7');
      } else {
        gradBola.addColorStop(0, '#A5F3FC');
        gradBola.addColorStop(0.6, '#22D3EE');
        gradBola.addColorStop(1, '#0891B2');
      }
      ctx.beginPath();
      ctx.arc(0, cyBola, 18, 0, Math.PI * 2);
      ctx.fillStyle = gradBola;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-6, cyBola - 7, 5.5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (jenis === 'lentera') {
      // Tiang kayu melengkung
      pathKotakBulat(ctx, -18, -60, 8, 60, 4);
      ctx.fillStyle = PALET.kayuDasar;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      pathKotakBulat(ctx, -16, -62, 26, 8, 4);
      ctx.fillStyle = PALET.kayuTerang;
      ctx.fill();
      ctx.stroke();

      // Kaca lentera
      const gradLen = ctx.createLinearGradient(-4, -50, 14, -22);
      if (terkunciPrasyarat) {
        gradLen.addColorStop(0, '#CBD5E1');
        gradLen.addColorStop(1, '#64748B');
      } else if (aktif) {
        gradLen.addColorStop(0, '#FEF08A');
        gradLen.addColorStop(1, '#F59E0B');
      } else {
        gradLen.addColorStop(0, '#FDE68A');
        gradLen.addColorStop(1, '#FB923C');
      }
      pathKotakBulat(ctx, -4, -50, 20, 26, 6);
      ctx.fillStyle = gradLen;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Topi lentera
      pathKotakBulat(ctx, -7, -54, 26, 8, 4);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.stroke();
    } else if (jenis === 'buku_mantra') {
      // Alas podium kecil
      pathKotakBulat(ctx, -14, -20, 28, 20, 5);
      ctx.fillStyle = '#64748B';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      const melayangY = -36 + (reducedMotion ? 0 : Math.sin(waktu * 3.5) * 3);
      ctx.save();
      ctx.translate(0, melayangY);
      // Sampul buku ungu/emas
      pathKotakBulat(ctx, -21, -13, 42, 26, 5);
      ctx.fillStyle = terkunciPrasyarat
        ? '#94A3B8'
        : aktif
          ? '#A855F7'
          : '#7C3AED';
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Halaman putih terbuka
      pathKotakBulat(ctx, -17, -10, 15, 20, 3);
      ctx.fillStyle = '#FFFDF5';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      pathKotakBulat(ctx, 2, -10, 15, 20, 3);
      ctx.fill();
      ctx.stroke();

      // Pita emas pembatas
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-1.5, -11, 3, 24);
      ctx.restore();
    } else if (jenis === 'tuas_kuno') {
      // Dudukan batu tuas
      pathKotakBulat(ctx, -20, -18, 40, 18, 7);
      ctx.fillStyle = terkunciPrasyarat ? '#64748B' : '#78716C';
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Batang tuas miring kiri (tertutup) -> kanan (aktif)
      const sudutTuas = aktif ? 0.52 : -0.52;
      ctx.save();
      ctx.translate(0, -16);
      ctx.rotate(sudutTuas);
      pathKotakBulat(ctx, -4, -34, 8, 34, 4);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -36, 9, 0, Math.PI * 2);
      ctx.fillStyle = terkunciPrasyarat
        ? '#94A3B8'
        : aktif
          ? '#22C55E'
          : '#EF4444';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (jenis === 'gong_emas') {
      // Rangka penyangga gong
      for (const px of [-20, 14]) {
        pathKotakBulat(ctx, px, -54, 6, 54, 3);
        ctx.fillStyle = PALET.kayuGelap;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
      }
      pathKotakBulat(ctx, -24, -58, 48, 8, 4);
      ctx.fillStyle = '#B91C1C';
      ctx.fill();
      ctx.stroke();

      // Piringan gong emas
      const gradGong = ctx.createRadialGradient(-4, -34, 3, 0, -30, 18);
      if (terkunciPrasyarat) {
        gradGong.addColorStop(0, '#E2E8F0');
        gradGong.addColorStop(1, '#64748B');
      } else {
        gradGong.addColorStop(0, '#FEF08A');
        gradGong.addColorStop(0.6, '#F59E0B');
        gradGong.addColorStop(1, '#B45309');
      }
      ctx.beginPath();
      ctx.arc(0, -30, 17, 0, Math.PI * 2);
      ctx.fillStyle = gradGong;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -30, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = aktif ? '#4ADE80' : '#FDE047';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (jenis === 'piala_permata') {
      // Alas & piala emas berpermata
      pathKotakBulat(ctx, -14, -10, 28, 10, 4);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      pathKotakBulat(ctx, -5, -24, 10, 15, 3);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.stroke();

      const gradPiala = ctx.createLinearGradient(-16, -50, 16, -24);
      if (terkunciPrasyarat) {
        gradPiala.addColorStop(0, '#E2E8F0');
        gradPiala.addColorStop(1, '#64748B');
      } else {
        gradPiala.addColorStop(0, '#FEF08A');
        gradPiala.addColorStop(1, '#D97706');
      }
      ctx.beginPath();
      ctx.moveTo(-17, -48);
      ctx.lineTo(17, -48);
      ctx.quadraticCurveTo(15, -23, 0, -23);
      ctx.quadraticCurveTo(-15, -23, -17, -48);
      ctx.closePath();
      ctx.fillStyle = gradPiala;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // Permata merah/hijau di tengah piala
      ctx.beginPath();
      ctx.arc(0, -37, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = terkunciPrasyarat
        ? '#94A3B8'
        : aktif
          ? '#22C55E'
          : '#F43F5E';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Default: 'peti' (Peti Harta Kayu)
      const gradKayu = ctx.createLinearGradient(-24, -40, 24, 0);
      gradKayu.addColorStop(0, terkunciPrasyarat ? '#94A3B8' : '#D99652');
      gradKayu.addColorStop(0.55, terkunciPrasyarat ? '#64748B' : '#A9662A');
      gradKayu.addColorStop(1, terkunciPrasyarat ? '#475569' : '#753F15');

      const tinggiBadan = aktif ? 24 : 38;
      pathKotakBulat(ctx, -24, -tinggiBadan, 48, tinggiBadan, 8);
      ctx.fillStyle = gradKayu;
      ctx.fill();

      for (const ex of [-16, 12]) {
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(ex, -tinggiBadan + 2, 4, tinggiBadan - 4);
      }

      pathKotakBulat(ctx, -24, -tinggiBadan, 48, tinggiBadan, 8);
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      if (aktif) {
        pathKotakBulat(ctx, -25, -42, 50, 16, 7);
        ctx.fillStyle = '#C98542';
        ctx.fill();
        ctx.lineWidth = TEBAL;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-24, -24);
        ctx.lineTo(24, -24);
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        pathKotakBulat(ctx, -19, -35, 22, 5, 2.5);
        ctx.fill();

        ctx.fillStyle = terkunciPrasyarat ? '#CBD5E1' : '#FFD447';
        ctx.beginPath();
        ctx.arc(0, -21, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();

        ctx.font = '900 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = OUTLINE;
        ctx.fillText(terkunciPrasyarat ? '🔒' : '?', 0, -20.5);
      }
    }

    // Koin melayang saat baru selesai
    if (aktif && item.timerBuka > 0) {
      const prog = 1 - item.timerBuka / 0.9;
      const ky = -46 - Math.sin(prog * Math.PI) * 42;
      ctx.fillStyle = '#FFD447';
      ctx.beginPath();
      ctx.arc(0, ky, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    ctx.restore();

    // Tampilkan lencana tanda tanya kecil jika siap dijawab, atau gembok + nama barang jika terkunci
    if (!aktif) {
      if (terkunciPrasyarat) {
        this.gambarLencanaKunci(
          ctx,
          cx,
          dasarY - 68,
          item.prasyaratLabel ?? 'Terkunci'
        );
      } else if (jenis !== 'peti') {
        const yBintang = dasarY - 66 + (reducedMotion ? 0 : Math.sin(waktu * 4) * 2.5);
        ctx.save();
        ctx.fillStyle = '#FFD447';
        ctx.beginPath();
        ctx.arc(cx, yBintang, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
        ctx.font = '900 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = OUTLINE;
        ctx.fillText('?', cx, yBintang + 0.5);
        ctx.restore();
      }
    }
  }

  private gambarGerbangSoal(
    ctx: CanvasRenderingContext2D,
    gb: GerbangSoalData,
    waktu: number,
    reducedMotion: boolean,
    terkunciPrasyarat: boolean
  ): void {
    const sisaTinggi = gb.h * (1 - gb.progressBuka);
    if (sisaTinggi <= 4) return;

    const ySekarang = gb.y + (gb.h - sisaTinggi);
    const cx = gb.x + gb.w / 2;

    ctx.save();
    if (!gb.terbuka && !terkunciPrasyarat) {
      const denyut = reducedMotion ? 1 : 0.88 + Math.sin(waktu * 4) * 0.12;
      const glow = ctx.createRadialGradient(
        cx,
        gb.y + gb.h / 2,
        6,
        cx,
        gb.y + gb.h / 2,
        52 * denyut
      );
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, gb.y + gb.h / 2, 52 * denyut, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createLinearGradient(
      gb.x,
      ySekarang,
      gb.x + gb.w,
      ySekarang
    );
    if (terkunciPrasyarat) {
      grad.addColorStop(0, '#94A3B8');
      grad.addColorStop(0.5, '#64748B');
      grad.addColorStop(1, '#475569');
    } else {
      grad.addColorStop(0, '#60A5FA');
      grad.addColorStop(0.5, '#3B82F6');
      grad.addColorStop(1, '#1D4ED8');
    }

    pathKotakBulat(ctx, gb.x, ySekarang, gb.w, sisaTinggi, 10);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let py = ySekarang + 16; py < ySekarang + sisaTinggi - 14; py += 28) {
      ctx.fillRect(gb.x + 5, py, gb.w - 10, 5);
    }

    pathKotakBulat(ctx, gb.x, ySekarang, gb.w, sisaTinggi, 10);
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    if (sisaTinggi > 46) {
      const cyMedali = ySekarang + sisaTinggi / 2;
      ctx.fillStyle = terkunciPrasyarat ? '#CBD5E1' : '#FFD447';
      ctx.beginPath();
      ctx.arc(cx, cyMedali, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.font = '900 15px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = OUTLINE;
      ctx.fillText(terkunciPrasyarat ? '🔒' : '?', cx, cyMedali + 0.5);

      if (!gb.terbuka && terkunciPrasyarat && gb.prasyaratLabel) {
        this.gambarLencanaKunci(ctx, cx, ySekarang - 14, gb.prasyaratLabel);
      }
    }

    ctx.restore();
  }

  /**
   * Pintu Masuk Zona berikutnya (Gua atau Kastil) di ujung level.
   */
  private gambarPintuZona(
    ctx: CanvasRenderingContext2D,
    finish: FinishData,
    tujuan: 'gua' | 'kastil',
    waktu: number,
    reducedMotion: boolean,
    terbuka: boolean
  ): void {
    const cx = finish.x + 10;
    const dasarY = finish.y;
    const label = tujuan === 'kastil' ? 'KASTIL →' : 'GUA →';

    let cached = this.cachePintuZona.get(tujuan);
    if (!cached) {
      const w = 166;
      const h = 158;
      const { canvas, ctx: c } = this.buatOffscreen(w, h);
      const midX = w / 2;
      const base = h - 8;

      const gradBatu = c.createLinearGradient(0, 12, w, base);
      gradBatu.addColorStop(0, tujuan === 'kastil' ? '#9B8AB4' : '#8493AA');
      gradBatu.addColorStop(0.5, tujuan === 'kastil' ? '#6D5C87' : '#5B6A82');
      gradBatu.addColorStop(1, tujuan === 'kastil' ? '#493C60' : '#3B485E');

      c.beginPath();
      c.moveTo(12, base);
      c.quadraticCurveTo(10, 18, midX, 16);
      c.quadraticCurveTo(w - 10, 18, w - 12, base);
      c.closePath();
      c.fillStyle = gradBatu;
      c.fill();
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      const gradDalam = c.createLinearGradient(0, 42, 0, base);
      gradDalam.addColorStop(0, tujuan === 'kastil' ? '#2B1038' : '#120926');
      gradDalam.addColorStop(1, tujuan === 'kastil' ? '#EA580C' : '#2D1654');
      c.beginPath();
      c.moveTo(34, base);
      c.quadraticCurveTo(36, 44, midX, 42);
      c.quadraticCurveTo(w - 36, 44, w - 34, base);
      c.closePath();
      c.fillStyle = gradDalam;
      c.fill();
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      pathKotakBulat(c, midX - 48, 4, 96, 28, 8);
      c.fillStyle = tujuan === 'kastil' ? '#F97316' : '#A855F7';
      c.fill();
      c.lineWidth = 2.6;
      c.strokeStyle = OUTLINE;
      c.stroke();
      c.font = '900 14px Nunito, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#FFFFFF';
      c.fillText(label, midX, 18);

      cached = { canvas, offsetX: midX, offsetY: base };
      this.cachePintuZona.set(tujuan, cached);
    }

    if (terbuka) {
      const denyut = reducedMotion ? 1 : 0.9 + Math.sin(waktu * 4) * 0.12;
      const glow = ctx.createRadialGradient(
        cx,
        dasarY - 52,
        10,
        cx,
        dasarY - 52,
        78 * denyut
      );
      glow.addColorStop(
        0,
        tujuan === 'kastil'
          ? 'rgba(251, 146, 60, 0.7)'
          : 'rgba(56, 189, 248, 0.65)'
      );
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, dasarY - 52, 78 * denyut, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.drawImage(
      cached.canvas,
      cx - cached.offsetX,
      dasarY - cached.offsetY
    );

    if (!terbuka) {
      this.gambarLencanaKunci(ctx, cx, dasarY - 52, 'Selesaikan Soal');
    }
  }

  private gambarAirTerjun(
    ctx: CanvasRenderingContext2D,
    at: AirTerjunData,
    waktu: number,
    modeGelap: boolean
  ): void {
    const grad = ctx.createLinearGradient(at.x, at.y, at.x + at.w, at.y + at.h);
    if (modeGelap) {
      grad.addColorStop(0, 'rgba(72, 165, 232, 0.78)');
      grad.addColorStop(1, 'rgba(30, 95, 175, 0.85)');
    } else {
      grad.addColorStop(0, 'rgba(130, 224, 255, 0.86)');
      grad.addColorStop(1, 'rgba(42, 149, 230, 0.9)');
    }

    ctx.save();
    pathKotakBulat(ctx, at.x - 12, at.y - 18, at.w + 24, 24, 10);
    ctx.fillStyle = '#6A7B96';
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = grad;
    ctx.fillRect(at.x, at.y, at.w, at.h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(at.x + 6, at.y);
    ctx.lineTo(at.x + 6, at.y + at.h);
    ctx.moveTo(at.x + at.w - 6, at.y);
    ctx.lineTo(at.x + at.w - 6, at.y + at.h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const lx = at.x + 20 + i * ((at.w - 40) / 5);
      const offset = ((waktu * 210 + i * 75) % 90) - 45;
      for (let ly = at.y + offset; ly < at.y + at.h - 20; ly += 90) {
        if (ly < at.y) continue;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, Math.min(at.y + at.h, ly + 36));
        ctx.stroke();
      }
    }

    const dasarY = at.y + at.h - 4;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < 7; i++) {
      const bx = at.x + 12 + i * ((at.w - 24) / 6);
      const r = 14 + Math.sin(waktu * 5 + i * 1.4) * 4;
      ctx.beginPath();
      ctx.arc(bx, dasarY, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private gambarAirSungai(
    ctx: CanvasRenderingContext2D,
    air: JurangAirData,
    waktu: number,
    modeGelap: boolean
  ): void {
    const grad = ctx.createLinearGradient(0, air.y, 0, air.y + air.h);
    if (modeGelap) {
      grad.addColorStop(0, '#369CE8');
      grad.addColorStop(1, '#154488');
    } else {
      grad.addColorStop(0, '#5AD1FF');
      grad.addColorStop(0.4, '#2996EA');
      grad.addColorStop(1, '#195AA8');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(air.x, air.y + air.h);
    ctx.lineTo(air.x, air.y + 6);
    const step = 28;
    for (let wx = 0; wx <= air.w; wx += step) {
      const wy = air.y + Math.sin(waktu * 3.6 + wx * 0.06) * 4.5;
      ctx.lineTo(air.x + wx, wy);
    }
    ctx.lineTo(air.x + air.w, air.y + air.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let wx = 0; wx <= air.w; wx += step) {
      const wy = air.y + Math.sin(waktu * 3.6 + wx * 0.06) * 4.5;
      if (wx === 0) ctx.moveTo(air.x + wx, wy);
      else ctx.lineTo(air.x + wx, wy);
    }
    ctx.stroke();
    ctx.restore();
  }

  private gambarDekorasiKastil(
    ctx: CanvasRenderingContext2D,
    dek: DekorasiData,
    waktu: number,
    reducedMotion: boolean
  ): void {
    const s = dek.skala ?? 1;
    ctx.save();
    ctx.translate(dek.x, dek.y);
    ctx.scale(s, s);

    if (dek.jenis === 'obor_kastil') {
      gambarBayanganKontak(ctx, 0, 0, 14, 4, 0.2);
      pathKotakBulat(ctx, -5, -52, 10, 52, 4);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      pathKotakBulat(ctx, -9, -58, 18, 9, 4);
      ctx.fillStyle = '#64748B';
      ctx.fill();
      ctx.stroke();

      const goyang = reducedMotion ? 0 : Math.sin(waktu * 11 + dek.x) * 3;
      const glow = ctx.createRadialGradient(0, -68, 3, 0, -68, 36);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -68, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-8, -58);
      ctx.quadraticCurveTo(-11, -74, goyang, -84);
      ctx.quadraticCurveTo(11, -74, 8, -58);
      ctx.closePath();
      ctx.fillStyle = '#F97316';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-4, -59);
      ctx.quadraticCurveTo(-5, -69, goyang * 0.6, -75);
      ctx.quadraticCurveTo(5, -69, 4, -59);
      ctx.closePath();
      ctx.fillStyle = '#FDE047';
      ctx.fill();
    } else if (dek.jenis === 'panji_kastil') {
      gambarBayanganKontak(ctx, 0, 0, 16, 4.5, 0.2);
      pathKotakBulat(ctx, -4, -96, 8, 96, 4);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      const kibar = reducedMotion ? 0 : Math.sin(waktu * 4.5 + dek.x) * 4;
      ctx.beginPath();
      ctx.moveTo(4, -92);
      ctx.quadraticCurveTo(22, -96 + kibar, 40, -88 + kibar);
      ctx.lineTo(35, -66 + kibar);
      ctx.lineTo(40, -46 + kibar);
      ctx.quadraticCurveTo(22, -50 + kibar, 4, -48);
      ctx.closePath();
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      this.gambarBintang(ctx, 21, -70 + kibar * 0.6, 6.5, '#FACC15');
    }

    ctx.restore();
  }

  private gambarDekorasi(
    ctx: CanvasRenderingContext2D,
    dek: DekorasiData,
    modeGelap: boolean
  ): void {
    const kunci = `${dek.jenis}_${dek.skala ?? 1}_${modeGelap ? 'd' : 'l'}`;
    let cached = this.cacheDekorasi.get(kunci);
    if (!cached) {
      cached = this.buatCacheDekorasi(dek.jenis, dek.skala ?? 1, modeGelap);
      this.cacheDekorasi.set(kunci, cached);
    }
    ctx.drawImage(
      cached.canvas,
      dek.x - cached.offsetX,
      dek.y - cached.offsetY
    );
  }

  private buatCacheDekorasi(
    jenis: DekorasiData['jenis'],
    skala: number,
    modeGelap: boolean
  ): CacheSprite {
    const s = skala;
    if (jenis === 'pohon_besar' || jenis === 'pohon_kecil') {
      const besar = jenis === 'pohon_besar';
      const w = (besar ? 170 : 125) * s;
      const h = (besar ? 215 : 165) * s;
      const { canvas, ctx } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 14;

      gambarBayanganKontak(ctx, cx + 4, dasarY, 44 * s, 9 * s, 0.22);

      const lebarBatang = (besar ? 26 : 20) * s;
      const tinggiBatang = (besar ? 95 : 70) * s;
      const gradBatang = ctx.createLinearGradient(
        cx - lebarBatang / 2,
        0,
        cx + lebarBatang / 2,
        0
      );
      gradBatang.addColorStop(0, PALET.kayuTerang);
      gradBatang.addColorStop(0.55, PALET.kayuDasar);
      gradBatang.addColorStop(1, PALET.kayuGelap);

      pathKotakBulat(
        ctx,
        cx - lebarBatang / 2,
        dasarY - tinggiBatang,
        lebarBatang,
        tinggiBatang,
        8 * s
      );
      ctx.fillStyle = gradBatang;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      const cyTajuk = dasarY - tinggiBatang - 16 * s;
      const bulatan = besar
        ? [
            { dx: -28 * s, dy: 8 * s, r: 34 * s },
            { dx: 28 * s, dy: 8 * s, r: 34 * s },
            { dx: 0, dy: -20 * s, r: 42 * s },
            { dx: 0, dy: 12 * s, r: 36 * s },
          ]
        : [
            { dx: -22 * s, dy: 6 * s, r: 26 * s },
            { dx: 22 * s, dy: 6 * s, r: 26 * s },
            { dx: 0, dy: -16 * s, r: 32 * s },
          ];

      const gradDaun = ctx.createLinearGradient(
        cx - 45 * s,
        cyTajuk - 55 * s,
        cx + 45 * s,
        cyTajuk + 45 * s
      );
      gradDaun.addColorStop(0, modeGelap ? '#5BB542' : '#85DF54');
      gradDaun.addColorStop(0.55, modeGelap ? '#3C8E32' : '#53B738');
      gradDaun.addColorStop(1, modeGelap ? '#276625' : '#358C29');

      ctx.fillStyle = OUTLINE;
      for (const b of bulatan) {
        ctx.beginPath();
        ctx.arc(cx + b.dx, cyTajuk + b.dy, b.r + TEBAL, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = gradDaun;
      for (const b of bulatan) {
        ctx.beginPath();
        ctx.arc(cx + b.dx, cyTajuk + b.dy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = modeGelap
        ? 'rgba(175, 240, 130, 0.35)'
        : 'rgba(198, 252, 136, 0.65)';
      ctx.beginPath();
      ctx.ellipse(
        cx - 16 * s,
        cyTajuk - 30 * s,
        16 * s,
        9 * s,
        -0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();

      return { canvas, offsetX: cx, offsetY: dasarY };
    }

    if (jenis === 'semak') {
      const w = 104 * s;
      const h = 64 * s;
      const { canvas, ctx } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 10;
      gambarBayanganKontak(ctx, cx, dasarY, 34 * s, 7 * s, 0.2);

      const bulatan = [
        { dx: -20 * s, dy: -12 * s, r: 17 * s },
        { dx: 20 * s, dy: -12 * s, r: 17 * s },
        { dx: 0, dy: -20 * s, r: 22 * s },
      ];
      ctx.fillStyle = OUTLINE;
      for (const b of bulatan) {
        ctx.beginPath();
        ctx.arc(cx + b.dx, dasarY + b.dy, b.r + TEBAL, 0, Math.PI * 2);
        ctx.fill();
      }
      const grad = ctx.createLinearGradient(0, dasarY - 42 * s, 0, dasarY);
      grad.addColorStop(0, '#85DF54');
      grad.addColorStop(1, '#39962D');
      ctx.fillStyle = grad;
      for (const b of bulatan) {
        ctx.beginPath();
        ctx.arc(cx + b.dx, dasarY + b.dy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(205, 255, 150, 0.6)';
      ctx.beginPath();
      ctx.ellipse(
        cx - 8 * s,
        dasarY - 28 * s,
        9 * s,
        4.5 * s,
        -0.35,
        0,
        Math.PI * 2
      );
      ctx.fill();

      return { canvas, offsetX: cx, offsetY: dasarY };
    }

    if (jenis === 'batu') {
      const w = 72 * s;
      const h = 50 * s;
      const { canvas, ctx } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 8;
      gambarBayanganKontak(ctx, cx, dasarY, 24 * s, 6 * s, 0.22);

      const grad = ctx.createLinearGradient(
        cx - 20 * s,
        dasarY - 28 * s,
        cx + 20 * s,
        dasarY
      );
      grad.addColorStop(0, '#AEBBD0');
      grad.addColorStop(0.6, '#8493AA');
      grad.addColorStop(1, '#5B6A82');

      ctx.beginPath();
      ctx.moveTo(cx - 22 * s, dasarY);
      ctx.quadraticCurveTo(
        cx - 24 * s,
        dasarY - 26 * s,
        cx - 2 * s,
        dasarY - 28 * s
      );
      ctx.quadraticCurveTo(cx + 22 * s, dasarY - 26 * s, cx + 23 * s, dasarY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.fillStyle = 'rgba(235, 243, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(
        cx - 7 * s,
        dasarY - 18 * s,
        7 * s,
        3.5 * s,
        -0.35,
        0,
        Math.PI * 2
      );
      ctx.fill();

      return { canvas, offsetX: cx, offsetY: dasarY };
    }

    if (jenis === 'bunga') {
      const w = 44 * s;
      const h = 40 * s;
      const { canvas, ctx } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 6;

      ctx.strokeStyle = '#3E9E2F';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, dasarY);
      ctx.quadraticCurveTo(cx - 3, dasarY - 12 * s, cx, dasarY - 20 * s);
      ctx.stroke();

      const kelopakY = dasarY - 22 * s;
      ctx.fillStyle = '#FF7EB3';
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(
          cx + Math.cos(ang) * 6 * s,
          kelopakY + Math.sin(ang) * 6 * s,
          4.5 * s,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(cx, kelopakY, 4.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      return { canvas, offsetX: cx, offsetY: dasarY };
    }

    const w = 150 * s;
    const h = 90 * s;
    const { canvas, ctx } = this.buatOffscreen(w, h);
    const cx = w / 2;
    const dasarY = h;
    ctx.fillStyle = modeGelap ? '#112926' : '#1D5C34';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(cx, dasarY);
      ctx.rotate(i * 0.28);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-16 * s, -42 * s, 0, -76 * s);
      ctx.quadraticCurveTo(16 * s, -42 * s, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return { canvas, offsetX: cx, offsetY: dasarY };
  }

  private gambarPapanStart(
    ctx: CanvasRenderingContext2D,
    papan: PapanLokasi
  ): void {
    if (!this.cachePapanStart || this.cachePapanStart.canvas.dataset?.teks !== papan.teks) {
      const w = 110;
      const h = 95;
      const { canvas, ctx: c } = this.buatOffscreen(w, h);
      canvas.dataset.teks = papan.teks;
      const cx = w / 2;
      const dasarY = h - 8;

      gambarBayanganKontak(c, cx, dasarY, 22, 6, 0.22);

      pathKotakBulat(c, cx - 7, dasarY - 56, 14, 56, 4);
      c.fillStyle = PALET.kayuDasar;
      c.fill();
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      const grad = c.createLinearGradient(
        cx - 42,
        dasarY - 76,
        cx + 42,
        dasarY - 38
      );
      grad.addColorStop(0, '#E2A35E');
      grad.addColorStop(0.5, PALET.kayuDasar);
      grad.addColorStop(1, PALET.kayuGelap);
      pathKotakBulat(c, cx - 44, dasarY - 78, 88, 36, 9);
      c.fillStyle = grad;
      c.fill();
      c.fillStyle = 'rgba(255, 228, 178, 0.45)';
      pathKotakBulat(c, cx - 39, dasarY - 74, 72, 6, 3);
      c.fill();
      pathKotakBulat(c, cx - 44, dasarY - 78, 88, 36, 9);
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      for (const px of [cx - 34, cx + 34]) {
        c.fillStyle = '#D6DFEC';
        c.beginPath();
        c.arc(px, dasarY - 60, 3.2, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 1.6;
        c.strokeStyle = OUTLINE;
        c.stroke();
      }

      c.font = '900 17px Nunito, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#FFFDF5';
      c.strokeStyle = OUTLINE;
      c.lineWidth = 4;
      c.strokeText(papan.teks, cx, dasarY - 59);
      c.fillText(papan.teks, cx, dasarY - 59);

      this.cachePapanStart = { canvas, offsetX: cx, offsetY: dasarY };
    }

    ctx.drawImage(
      this.cachePapanStart.canvas,
      papan.x - this.cachePapanStart.offsetX,
      papan.y - this.cachePapanStart.offsetY
    );
  }

  private gambarCheckpoint(
    ctx: CanvasRenderingContext2D,
    cp: CheckpointData,
    waktu: number,
    reducedMotion: boolean,
    terkunciPrasyarat: boolean
  ): void {
    const cx = cp.x;
    const dasarY = cp.y;
    gambarBayanganKontak(ctx, cx, dasarY, 18, 5, 0.22);

    pathKotakBulat(ctx, cx - 5, dasarY - 82, 10, 82, 4);
    ctx.fillStyle = PALET.kayuDasar;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = '#FFD447';
    ctx.beginPath();
    ctx.arc(cx, dasarY - 84, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const offsetTurun = (1 - cp.tinggiBendera) * 34;
    const by = dasarY - 76 + offsetTurun;
    const berkibar =
      cp.aktif && !reducedMotion ? Math.sin(waktu * 7.5 + cx) * 4.5 : 0;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + 4, by);
    ctx.quadraticCurveTo(cx + 26, by - 4 + berkibar, cx + 48, by + 4 + berkibar);
    ctx.lineTo(cx + 48, by + 28 + berkibar);
    ctx.quadraticCurveTo(cx + 26, by + 22 + berkibar, cx + 4, by + 26);
    ctx.closePath();

    const gradBendera = ctx.createLinearGradient(cx + 4, by, cx + 48, by + 28);
    if (cp.aktif) {
      gradBendera.addColorStop(0, '#FF5C5C');
      gradBendera.addColorStop(1, '#D62839');
    } else {
      gradBendera.addColorStop(0, '#CBD5E1');
      gradBendera.addColorStop(1, '#94A3B8');
    }
    ctx.fillStyle = gradBendera;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    if (cp.aktif) {
      this.gambarBintang(
        ctx,
        cx + 25,
        by + 14 + berkibar * 0.55,
        6.5,
        '#FFFDF2'
      );
    } else {
      ctx.font = '900 13px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = OUTLINE;
      ctx.fillText(terkunciPrasyarat ? '🔒' : '?', cx + 25, by + 14);
    }
    ctx.restore();

    if (!cp.aktif && terkunciPrasyarat && cp.prasyaratLabel) {
      this.gambarLencanaKunci(ctx, cx, dasarY - 102, cp.prasyaratLabel);
    }
  }

  private gambarFinishArea(
    ctx: CanvasRenderingContext2D,
    finish: FinishData,
    waktu: number,
    reducedMotion: boolean,
    terbuka: boolean
  ): void {
    const startX = finish.x - finish.lebarLantai / 2;
    const kotak = 14;
    const jumlahKolom = Math.floor(finish.lebarLantai / kotak);

    ctx.save();
    pathKotakBulat(ctx, startX, finish.y - 8, jumlahKolom * kotak, 16, 4);
    ctx.clip();
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < jumlahKolom; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#1F2A44';
        ctx.fillRect(startX + c * kotak, finish.y - 8 + r * 8, kotak, 8);
      }
    }
    ctx.restore();
    pathKotakBulat(ctx, startX, finish.y - 8, jumlahKolom * kotak, 16, 4);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    if (!this.cachePapanFinish) {
      const w = 132;
      const h = 115;
      const { canvas, ctx: c } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 8;

      pathKotakBulat(c, cx - 6, dasarY - 76, 12, 76, 4);
      c.fillStyle = '#D5DEE9';
      c.fill();
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      const gradMerah = c.createLinearGradient(
        cx - 52,
        dasarY - 100,
        cx + 52,
        dasarY - 58
      );
      gradMerah.addColorStop(0, '#FF6B6B');
      gradMerah.addColorStop(1, '#D62839');
      pathKotakBulat(c, cx - 52, dasarY - 100, 104, 38, 10);
      c.fillStyle = gradMerah;
      c.fill();
      c.fillStyle = 'rgba(255, 220, 220, 0.38)';
      pathKotakBulat(c, cx - 46, dasarY - 96, 84, 6, 3);
      c.fill();
      pathKotakBulat(c, cx - 52, dasarY - 100, 104, 38, 10);
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      c.font = '900 18px Nunito, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#FFFFFF';
      c.strokeStyle = OUTLINE;
      c.lineWidth = 4;
      c.strokeText('FINISH', cx, dasarY - 80);
      c.fillText('FINISH', cx, dasarY - 80);

      this.cachePapanFinish = { canvas, offsetX: cx, offsetY: dasarY };
    }

    ctx.drawImage(
      this.cachePapanFinish.canvas,
      finish.x - 24 - this.cachePapanFinish.offsetX,
      finish.y - 6 - this.cachePapanFinish.offsetY
    );

    const petiX = finish.x + 36;
    const petiY = finish.y - 6;
    if (terbuka) {
      const denyutGlow = reducedMotion ? 1 : 0.88 + Math.sin(waktu * 4) * 0.14;
      const glow = ctx.createRadialGradient(
        petiX,
        petiY - 22,
        4,
        petiX,
        petiY - 22,
        48 * denyutGlow
      );
      glow.addColorStop(0, 'rgba(255, 232, 102, 0.72)');
      glow.addColorStop(0.6, 'rgba(255, 200, 50, 0.25)');
      glow.addColorStop(1, 'rgba(255, 200, 50, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(petiX, petiY - 22, 48 * denyutGlow, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!this.cachePetiEmas) {
      const w = 70;
      const h = 62;
      const { canvas, ctx: c } = this.buatOffscreen(w, h);
      const cx = w / 2;
      const dasarY = h - 8;
      gambarBayanganKontak(c, cx, dasarY, 24, 6, 0.24);

      const gradEmas = c.createLinearGradient(
        cx - 22,
        dasarY - 40,
        cx + 22,
        dasarY
      );
      gradEmas.addColorStop(0, '#FFE875');
      gradEmas.addColorStop(0.55, '#F5B324');
      gradEmas.addColorStop(1, '#C97B0C');

      pathKotakBulat(c, cx - 22, dasarY - 38, 44, 36, 9);
      c.fillStyle = gradEmas;
      c.fill();
      c.lineWidth = TEBAL;
      c.strokeStyle = OUTLINE;
      c.stroke();

      c.beginPath();
      c.moveTo(cx - 22, dasarY - 22);
      c.lineTo(cx + 22, dasarY - 22);
      c.stroke();

      pathKotakBulat(c, cx - 6, dasarY - 27, 12, 12, 4);
      c.fillStyle = '#4DD4FF';
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = OUTLINE;
      c.stroke();

      c.fillStyle = 'rgba(255, 255, 235, 0.65)';
      pathKotakBulat(c, cx - 17, dasarY - 34, 20, 5, 2.5);
      c.fill();

      this.cachePetiEmas = { canvas, offsetX: cx, offsetY: dasarY };
    }

    ctx.drawImage(
      this.cachePetiEmas.canvas,
      petiX - this.cachePetiEmas.offsetX,
      petiY - this.cachePetiEmas.offsetY
    );

    if (!terbuka) {
      this.gambarLencanaKunci(ctx, finish.x, finish.y - 116, 'Kalahkan Bos');
    }
  }

  /**
   * Menggambar Bos Naga kartun 2.5D dan Kristal Serang untuk pertarungan 5 soal di Zona Kastil.
   */
  private gambarBosNaga(
    ctx: CanvasRenderingContext2D,
    bos: BosNagaData,
    waktu: number,
    reducedMotion: boolean,
    semuaSoalJalurSelesai: boolean
  ): void {
    if (bos.dikalahkan) return;

    // 1. Kristal Serang yang disentuh pemain untuk melancarkan serangan soal ke Bos Naga
    const kx = bos.kristalX;
    const ky = bos.kristalY + (reducedMotion ? 0 : Math.sin(waktu * 4.5) * 6);
    gambarBayanganKontak(ctx, kx, bos.lantaiY, 18, 5, 0.24);

    if (semuaSoalJalurSelesai) {
      const glowKristal = ctx.createRadialGradient(kx, ky, 4, kx, ky, 36);
      glowKristal.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
      glowKristal.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glowKristal;
      ctx.beginPath();
      ctx.arc(kx, ky, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(kx, ky);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fillStyle = semuaSoalJalurSelesai ? '#38BDF8' : '#94A3B8';
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(semuaSoalJalurSelesai ? '⚔' : '🔒', 0, 1);
    ctx.restore();

    // 2. Tubuh Bos Naga
    const melayang = reducedMotion ? 0 : Math.sin(waktu * 2.8) * 10;
    const cx = bos.x;
    const cy = bos.y - 82 + melayang;
    gambarBayanganKontak(ctx, cx, bos.lantaiY, 56, 11, 0.28);

    const flashKena =
      bos.timerTerkena > 0 && Math.floor(bos.timerTerkena * 20) % 2 === 0;
    const kepakSayap = reducedMotion ? 0 : Math.sin(waktu * 5.2) * 0.28;

    ctx.save();
    ctx.translate(cx, cy);
    if (bos.timerTerkena > 0) {
      ctx.translate(Math.sin(bos.timerTerkena * 45) * 6, 0);
    }

    // Sayap belakang besar
    ctx.save();
    ctx.translate(16, -24);
    ctx.rotate(kepakSayap);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(68, -76, 108, -26);
    ctx.quadraticCurveTo(72, -4, 60, 18);
    ctx.quadraticCurveTo(32, 6, 0, 20);
    ctx.closePath();
    ctx.fillStyle = flashKena ? '#FFFFFF' : '#991B1B';
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();

    // Ekor naga berujung runcing
    ctx.beginPath();
    ctx.moveTo(32, 24);
    ctx.quadraticCurveTo(85, 42, 108, 8);
    ctx.lineTo(122, 16);
    ctx.lineTo(106, 30);
    ctx.quadraticCurveTo(74, 58, 22, 42);
    ctx.closePath();
    ctx.fillStyle = flashKena ? '#FFFFFF' : '#DC2626';
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Badan bulat berotot naga
    const gradBadan = ctx.createRadialGradient(-16, -10, 8, 6, 10, 62);
    gradBadan.addColorStop(0, flashKena ? '#FFFFFF' : '#FB7185');
    gradBadan.addColorStop(0.5, flashKena ? '#FEE2E2' : '#DC2626');
    gradBadan.addColorStop(1, flashKena ? '#FCA5A5' : '#991B1B');
    ctx.beginPath();
    ctx.ellipse(6, 14, 46, 52, 0.12, 0, Math.PI * 2);
    ctx.fillStyle = gradBadan;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Perut sisik kuning keemasan
    ctx.beginPath();
    ctx.ellipse(-10, 22, 24, 34, 0.1, 0, Math.PI * 2);
    ctx.fillStyle = flashKena ? '#FEF9C3' : '#FACC15';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Tanduk emas
    for (const [hx, hy] of [
      [-10, -56],
      [14, -58],
    ]) {
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy + 14);
      ctx.lineTo(hx + 6, hy - 14);
      ctx.lineTo(hx + 12, hy + 14);
      ctx.closePath();
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    // Kepala naga menghadap kiri ke pemain
    const gradKepala = ctx.createLinearGradient(-56, -54, 20, -10);
    gradKepala.addColorStop(0, flashKena ? '#FFFFFF' : '#F87171');
    gradKepala.addColorStop(1, flashKena ? '#FCA5A5' : '#B91C1C');
    pathKotakBulat(ctx, -56, -52, 66, 44, 18);
    ctx.fillStyle = gradKepala;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Mata menyala
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(-28, -34, 7.5, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-30, -34, 3, 0, Math.PI * 2);
    ctx.fill();

    // Semburan api kecil di mulut saat menyerang
    if (bos.timerSerang > 0) {
      ctx.beginPath();
      ctx.moveTo(-56, -24);
      ctx.quadraticCurveTo(-92, -36, -108, -22);
      ctx.quadraticCurveTo(-92, -10, -56, -16);
      ctx.closePath();
      ctx.fillStyle = '#F97316';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    ctx.restore();
  }

  private gambarBolaApi(
    ctx: CanvasRenderingContext2D,
    api: BolaApiData,
    waktu: number
  ): void {
    ctx.save();
    ctx.translate(api.x, api.y);
    const denyut = 1 + Math.sin(waktu * 18) * 0.12;

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, api.radius * 2.1);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, api.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, api.radius * denyut, 0, Math.PI * 2);
    ctx.fillStyle = '#F97316';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-2, -2, api.radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.restore();
  }

  private gambarKoin(
    ctx: CanvasRenderingContext2D,
    koin: KoinData,
    waktu: number,
    permukaanY: number | null,
    reducedMotion: boolean
  ): void {
    const fase = koin.fase ?? koin.x * 0.02;
    const melayang = reducedMotion ? 0 : Math.sin(waktu * 3.4 + fase) * 4.5;
    const cy = koin.y + melayang;
    const putar = reducedMotion
      ? 1
      : 0.38 + 0.62 * Math.abs(Math.cos(waktu * 3.6 + fase));

    if (permukaanY !== null) {
      const jarak = Math.max(0, permukaanY - cy);
      const faktor = Math.max(0.3, 1 - jarak / 220);
      gambarBayanganKontak(
        ctx,
        koin.x,
        permukaanY,
        13 * faktor,
        4 * faktor,
        0.2 * faktor
      );
    }

    if (!this.cacheGlowKoin) {
      const { canvas, ctx: gctx } = this.buatOffscreen(56, 56);
      const glow = gctx.createRadialGradient(28, 28, 2, 28, 28, 24);
      glow.addColorStop(0, 'rgba(255, 235, 115, 0.55)');
      glow.addColorStop(1, 'rgba(255, 235, 115, 0)');
      gctx.fillStyle = glow;
      gctx.beginPath();
      gctx.arc(28, 28, 24, 0, Math.PI * 2);
      gctx.fill();
      this.cacheGlowKoin = canvas;
    }

    if (!this.cacheKoin) {
      const { canvas, ctx: kctx } = this.buatOffscreen(40, 40);
      kctx.translate(20, 20);
      const r = 14;
      const grad = kctx.createRadialGradient(-4, -5, 2, 0, 0, r);
      grad.addColorStop(0, '#FFF59D');
      grad.addColorStop(0.55, '#FFD02E');
      grad.addColorStop(1, '#E68A00');

      kctx.beginPath();
      kctx.arc(0, 0, r, 0, Math.PI * 2);
      kctx.fillStyle = grad;
      kctx.fill();
      kctx.lineWidth = TEBAL;
      kctx.strokeStyle = OUTLINE;
      kctx.stroke();

      kctx.beginPath();
      kctx.moveTo(0, -6);
      kctx.lineTo(0, 6);
      kctx.lineWidth = 3;
      kctx.strokeStyle = '#FFF7C2';
      kctx.stroke();
      this.cacheKoin = canvas;
    }

    ctx.drawImage(this.cacheGlowKoin, koin.x - 28, cy - 28);

    ctx.save();
    ctx.translate(koin.x, cy);
    ctx.scale(putar, 1);
    ctx.drawImage(this.cacheKoin, -20, -20);
    ctx.restore();
  }

  private gambarMusuhPatroli(
    ctx: CanvasRenderingContext2D,
    m: MusuhPatroliData
  ): void {
    const cx = m.x + m.w / 2;
    const dasarY = m.y + m.h;

    if (!m.hidup) {
      gambarBayanganKontak(ctx, cx, dasarY, 22, 5, 0.2);
      ctx.save();
      ctx.translate(cx, dasarY - 7);
      ctx.scale(1.32, 0.32);
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#B84437';
      ctx.fill();
      ctx.lineWidth = TEBAL;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.restore();
      return;
    }

    const ayun = Math.sin(m.faseJalan) * 2.5;
    const miring = Math.sin(m.faseJalan) * 0.08;
    gambarBayanganKontak(ctx, cx, dasarY, 21, 5.5, 0.23);

    ctx.save();
    ctx.translate(cx, dasarY);
    ctx.rotate(miring);

    const kakiKiriY = -4 + Math.max(0, Math.sin(m.faseJalan)) * -4;
    const kakiKananY = -4 + Math.max(0, -Math.sin(m.faseJalan)) * -4;
    for (const [kx, ky] of [
      [-10, kakiKiriY],
      [10, kakiKananY],
    ]) {
      ctx.fillStyle = '#5A241E';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 7.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    const cyBadan = -22 + ayun;
    const grad = ctx.createRadialGradient(-7, cyBadan - 8, 3, 0, cyBadan, 24);
    grad.addColorStop(0, '#E86A54');
    grad.addColorStop(0.55, '#C44536');
    grad.addColorStop(1, '#8C2920');

    ctx.beginPath();
    ctx.ellipse(0, cyBadan, 21, 18.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 205, 185, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-9, cyBadan - 10, 6, 3, -0.45, 0, Math.PI * 2);
    ctx.fill();

    const arah = m.arah;
    for (const ex of [-7.5, 7.5]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + arah * 2, cyBadan - 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(ex + arah * 3.5, cyBadan - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-13 + arah * 2, cyBadan - 10);
    ctx.lineTo(-4 + arah * 2, cyBadan - 6.5);
    ctx.moveTo(13 + arah * 2, cyBadan - 10);
    ctx.lineTo(4 + arah * 2, cyBadan - 6.5);
    ctx.stroke();

    ctx.restore();
  }

  private gambarPemain(
    ctx: CanvasRenderingContext2D,
    level: LevelData,
    p: PemainState,
    waktu: number
  ): void {
    if (p.kebalTimer > 0 && Math.floor(p.kebalTimer * 16) % 2 === 0) {
      return;
    }

    const cx = p.x + p.w / 2;
    const kakiY = p.y + p.h;
    const permukaan = this.cariPermukaanDiBawah(level, cx, kakiY);

    if (permukaan !== null) {
      const jarak = Math.max(0, permukaan - kakiY);
      const faktor = Math.max(0.28, 1 - jarak / 190);
      gambarBayanganKontak(
        ctx,
        cx,
        permukaan,
        20 * faktor,
        5.5 * faktor,
        0.24 * faktor
      );
    }

    const sedangLari = p.diTanah && Math.abs(p.vx) > 25 && !p.sedangMenunduk;
    const napas =
      p.diTanah && !sedangLari ? Math.sin(p.waktuDiam * 3.8) * 1.6 : 0;
    const miringLari = sedangLari ? p.arah * 0.08 : 0;
    const kedipMata = Math.sin(waktu * 2.1) > 0.96;

    ctx.save();
    ctx.translate(cx, kakiY);
    ctx.rotate(miringLari);
    ctx.scale(p.skalaX, p.skalaY);

    const faktorTunduk = p.sedangMenunduk ? 0.72 : 1;
    ctx.scale(1, faktorTunduk);

    const ayunKaki = sedangLari ? Math.sin(p.faseGerak) * 7 : 0;
    for (const [kx, ky] of [
      [-8 + ayunKaki, -5],
      [8 - ayunKaki, -5],
    ]) {
      pathKotakBulat(ctx, kx - 5.5, ky - 5, 11, 10, 4.5);
      ctx.fillStyle = '#334E7B';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    const badanY = -23 + napas;
    const gradBadan = ctx.createLinearGradient(-12, badanY, 12, badanY + 18);
    gradBadan.addColorStop(0, '#4FA8FF');
    gradBadan.addColorStop(1, '#2468C8');
    pathKotakBulat(ctx, -12, badanY, 24, 17, 8);
    ctx.fillStyle = gradBadan;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(0, badanY + 8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    const ayunTangan = sedangLari ? Math.sin(p.faseGerak) * 5 : 0;
    for (const [tx, ty] of [
      [-15, badanY + 4 - ayunTangan * 0.5],
      [15, badanY + 4 + ayunTangan * 0.5],
    ]) {
      ctx.fillStyle = '#6DC0FF';
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    const kepalaY = -49 + napas;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, kepalaY);
    ctx.lineTo(p.arah * -3, kepalaY - 10);
    ctx.stroke();

    ctx.fillStyle = '#5EEAD4';
    ctx.beginPath();
    ctx.arc(p.arah * -3, kepalaY - 12, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    for (const ex of [-19, 19]) {
      pathKotakBulat(ctx, ex - 4, kepalaY + 9, 8, 14, 4);
      ctx.fillStyle = '#FFB703';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }

    const gradKepala = ctx.createLinearGradient(-18, kepalaY, 18, kepalaY + 30);
    gradKepala.addColorStop(0, '#78C8FF');
    gradKepala.addColorStop(0.55, '#3E96F5');
    gradKepala.addColorStop(1, '#2165C2');
    pathKotakBulat(ctx, -18, kepalaY, 36, 30, 13);
    ctx.fillStyle = gradKepala;
    ctx.fill();
    ctx.lineWidth = TEBAL;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = 'rgba(235, 250, 255, 0.58)';
    ctx.beginPath();
    ctx.ellipse(-7, kepalaY + 5, 8, 3.2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    const visorOffsetX = p.arah * 2.5;
    pathKotakBulat(ctx, -13 + visorOffsetX, kepalaY + 8, 26, 17, 8);
    ctx.fillStyle = '#18243E';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    for (const mx of [-5.5, 5.5]) {
      if (kedipMata) {
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(mx + visorOffsetX - 3, kepalaY + 16.5);
        ctx.lineTo(mx + visorOffsetX + 3, kepalaY + 16.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#67E8F9';
        ctx.beginPath();
        ctx.ellipse(
          mx + visorOffsetX + p.arah * 1.2,
          kepalaY + 16.5,
          3.2,
          4.2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(
          mx + visorOffsetX + p.arah * 1.2 - 1,
          kepalaY + 15,
          1.3,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private gambarBintang(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    warna: string
  ): void {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = warna;
    ctx.fill();
    ctx.restore();
  }

  private gambarPartikel(
    ctx: CanvasRenderingContext2D,
    daftar: Partikel[]
  ): void {
    for (const pt of daftar) {
      const alpha = Math.max(0, Math.min(1, pt.sisaHidup / pt.umurTotal));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotasi);

      if (pt.bentuk === 'bintang') {
        this.gambarBintang(ctx, 0, 0, pt.ukuran, pt.warna);
      } else if (pt.bentuk === 'konfeti') {
        ctx.fillStyle = pt.warna;
        ctx.fillRect(-pt.ukuran, -pt.ukuran * 0.5, pt.ukuran * 2, pt.ukuran);
      } else {
        ctx.fillStyle = pt.warna;
        ctx.beginPath();
        ctx.arc(0, 0, pt.ukuran, 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline) {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = OUTLINE;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
}
