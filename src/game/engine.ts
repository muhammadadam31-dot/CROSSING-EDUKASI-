import { PengelolaAudio } from './audio';
import { KONSTANTA_GAME } from './config';
import { buatDataLevelGua } from './level-gua';
import { buatDataLevelHutan } from './level-hutan';
import { buatDataLevelKastil } from './level-kastil';
import { RendererGame } from './render';
import { PengelolaBankSoal } from './soal';
import {
  BolaApiData,
  CallbackSelesaiGame,
  ConfigSoal,
  HudSnapshot,
  InputState,
  LevelData,
  Partikel,
  PemainState,
  PemanggilSoalFn,
  RiwayatSalah,
  StatusGame,
  TipeZona,
} from './types';

/**
 * Engine inti game platformer 2D.
 * Mengelola fisika, tabrakan, kamera lerp 2D, beragam barang soal berprasyarat,
 * Zona Hutan -> Gua -> Kastil, serta pertarungan Bos Naga 5 ronde.
 */
export class EnginePlatformer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private renderer = new RendererGame();
  public audio = new PengelolaAudio();

  private configSoal: ConfigSoal;
  private bankSoal: PengelolaBankSoal;
  private pemanggilSoal?: PemanggilSoalFn;
  private onSelesai?: CallbackSelesaiGame;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private level: LevelData;
  private pemain: PemainState;
  private partikel: Partikel[] = [];
  private bolaApi: BolaApiData[] = [];

  private status: StatusGame = 'AWAL';
  private nyawa: number = KONSTANTA_GAME.NYAWA_MAKSIMAL;
  private koinTerkumpul = 0;
  private totalKoinPetualangan = 0;
  private skor = 0;
  private benar = 0;
  private salah = 0;
  private riwayatSalah: RiwayatSalah[] = [];

  private soalTerpenuhiZona = new Set<string>();
  private pesanInfo: string | null = null;
  private pesanInfoTimer = 0;
  private pesanInfoKey = 0;
  private cooldownFinish = 0;

  private transisiFase: 'none' | 'keluar' | 'masuk' = 'none';
  private transisiOpasitas = 0;
  private tujuanTransisi: TipeZona = 'gua';

  private waktuMainDetik = 0;
  private waktuAnimasi = 0;
  private waktuPetunjuk = 0;
  private tampilPetunjuk = true;

  private modeGelap = false;
  private layarPenuh = false;
  private reducedMotion = false;

  private denyutNyawaKey = 0;
  private goyangKoinKey = 0;

  private kameraX = 0;
  private kameraY = 220;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensitas = 0;

  private titikCheckpoint: { x: number; y: number };
  private adaCheckpointAktif = false;
  private cooldownPeti = new Map<string, number>();

  private input: InputState = {
    kiri: false,
    kanan: false,
    lompatTahan: false,
    lompatBaruDitekan: false,
    bawah: false,
  };
  private tombolAktifKeyboard = new Set<string>();
  private tombolSentuhAktif = new Set<string>();

  private rafId: number | null = null;
  private waktuFrameTerakhir = 0;
  private sudahBerhenti = false;

  private dpr = 1;
  private lebarLayar = 960;
  private tinggiLayar = 540;
  private perluGambarUlang = true;
  private statusGambarTerakhir: StatusGame | null = null;

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleVisibilityChangeBound: () => void;
  private handleFullscreenChangeBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    configSoal: ConfigSoal,
    onHudUpdate: (hud: HudSnapshot) => void,
    pemanggilSoal?: PemanggilSoalFn,
    onSelesai?: CallbackSelesaiGame
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Konteks Canvas 2D tidak tersedia.');
    }
    this.ctx = context;
    this.configSoal = configSoal;
    this.bankSoal = new PengelolaBankSoal(configSoal);
    this.pemanggilSoal = pemanggilSoal;
    this.onHudUpdate = onHudUpdate;
    this.onSelesai = onSelesai;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
    }

    const hutan = buatDataLevelHutan();
    const gua = buatDataLevelGua();
    const kastil = buatDataLevelKastil();
    this.totalKoinPetualangan =
      hutan.koin.length +
      hutan.peti.length * KONSTANTA_GAME.BONUS_KOIN_PETI +
      gua.koin.length +
      gua.peti.length * KONSTANTA_GAME.BONUS_KOIN_PETI +
      kastil.koin.length +
      kastil.peti.length * KONSTANTA_GAME.BONUS_KOIN_PETI;

    this.level = hutan;
    this.titikCheckpoint = { ...this.level.titikStart };
    this.pemain = this.buatPemainAwal();
    this.sesuaikanKameraLangsung();

    this.handleResizeBound = () => this.perbaruiUkuranCanvas();
    this.handleKeyDownBound = (e) => this.padaKeyDown(e);
    this.handleKeyUpBound = (e) => this.padaKeyUp(e);
    this.handleBlurBound = () => this.bersihkanSemuaInput();
    this.handleVisibilityChangeBound = () => {
      if (document.hidden) {
        this.bersihkanSemuaInput();
      } else {
        this.waktuFrameTerakhir = performance.now();
        this.perluGambarUlang = true;
      }
    };
    this.handleFullscreenChangeBound = () => {
      this.layarPenuh = Boolean(document.fullscreenElement);
      this.kirimHud();
    };
  }

  private buatPemainAwal(): PemainState {
    return {
      x: this.titikCheckpoint.x,
      y: this.titikCheckpoint.y,
      w: 34,
      h: 56,
      vx: 0,
      vy: 0,
      arah: 1,
      diTanah: false,
      sedangMenunduk: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      menahanLompat: false,
      abaikanPlatformTipisTimer: 0,
      kebalTimer: 0,
      skalaX: 1,
      skalaY: 1,
      faseGerak: 0,
      waktuDiam: 0,
      diPlatformTipis: false,
    };
  }

  public pasang(): void {
    this.perbaruiUkuranCanvas();
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener(
      'visibilitychange',
      this.handleVisibilityChangeBound
    );
    document.addEventListener(
      'fullscreenchange',
      this.handleFullscreenChangeBound
    );

    this.kirimHud();
    this.waktuFrameTerakhir = performance.now();
    const loop = (sekarang: number) => {
      if (this.sudahBerhenti) return;
      const rawDt = (sekarang - this.waktuFrameTerakhir) / 1000;
      this.waktuFrameTerakhir = sekarang;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.perbarui(dt);

      const statusAktif = this.status;
      const statusBerubah = statusAktif !== this.statusGambarTerakhir;
      const animasiAktif =
        statusAktif === 'BERMAIN' ||
        statusAktif === 'AWAL' ||
        statusAktif === 'TRANSISI' ||
        (statusAktif === 'MENANG' && this.partikel.length > 0);

      if (animasiAktif || statusBerubah || this.perluGambarUlang) {
        this.gambar();
        this.statusGambarTerakhir = statusAktif;
        this.perluGambarUlang = false;
      }

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public lepas(): void {
    this.sudahBerhenti = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChangeBound
    );
    document.removeEventListener(
      'fullscreenchange',
      this.handleFullscreenChangeBound
    );
    this.renderer.bersihkanCache();
  }

  public perbaruiUkuranCanvas(): void {
    const parent = this.canvas.parentElement;
    const lebar = parent ? parent.clientWidth : window.innerWidth;
    const tinggi = parent ? parent.clientHeight : window.innerHeight;
    const isPerangkatSentuh =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 900);
    const batasDpr = isPerangkatSentuh ? 1.75 : 2.25;
    this.dpr = Math.min(window.devicePixelRatio || 1, batasDpr);
    this.lebarLayar = Math.max(320, lebar);
    this.tinggiLayar = Math.max(240, tinggi);

    this.canvas.width = Math.round(this.lebarLayar * this.dpr);
    this.canvas.height = Math.round(this.tinggiLayar * this.dpr);
    this.canvas.style.width = `${this.lebarLayar}px`;
    this.canvas.style.height = `${this.tinggiLayar}px`;
    this.perluGambarUlang = true;
  }

  public mulaiBermainDariAwal(): void {
    this.audio.bukaKunci();
    this.audio.suaraKlik();
    this.bankSoal.resetDanAcak();
    this.renderer.bersihkanCache();
    this.level = buatDataLevelHutan();
    this.titikCheckpoint = { ...this.level.titikStart };
    this.adaCheckpointAktif = false;
    this.soalTerpenuhiZona.clear();
    this.cooldownPeti.clear();
    this.pemain = this.buatPemainAwal();
    this.partikel = [];
    this.bolaApi = [];
    this.nyawa = KONSTANTA_GAME.NYAWA_MAKSIMAL;
    this.koinTerkumpul = 0;
    this.skor = 0;
    this.benar = 0;
    this.salah = 0;
    this.riwayatSalah = [];
    this.pesanInfo = null;
    this.pesanInfoTimer = 0;
    this.transisiFase = 'none';
    this.transisiOpasitas = 0;
    this.waktuMainDetik = 0;
    this.waktuPetunjuk = 0;
    this.tampilPetunjuk = true;
    this.status = 'BERMAIN';
    this.bersihkanSemuaInput();
    this.sesuaikanKameraLangsung();
    this.kirimHud();
  }

  public ulangiDariCheckpointTerakhir(): void {
    this.audio.bukaKunci();
    this.audio.suaraKlik();
    this.nyawa = KONSTANTA_GAME.NYAWA_MAKSIMAL;
    this.pemain = this.buatPemainAwal();
    this.pemain.kebalTimer = KONSTANTA_GAME.DURASI_KEBAL;
    this.partikel = [];
    this.bolaApi = [];
    if (this.level.bosNaga) {
      this.level.bosNaga.cooldownApi = 2.0;
      this.level.bosNaga.cooldownSentuh = 0;
    }
    for (const m of this.level.musuh) {
      m.hidup = true;
      m.timerGepeng = 0;
    }
    this.status = 'BERMAIN';
    this.bersihkanSemuaInput();
    this.sesuaikanKameraLangsung();
    this.kirimHud();
  }

  public jedaAtauLanjut(): void {
    if (this.status === 'BERMAIN') {
      this.audio.suaraKlik();
      this.status = 'JEDA';
      this.bersihkanSemuaInput();
      this.kirimHud();
    } else if (this.status === 'JEDA') {
      this.audio.suaraKlik();
      this.status = 'BERMAIN';
      this.kirimHud();
    }
  }

  public jeda(): void {
    if (this.status === 'BERMAIN') {
      this.status = 'JEDA';
      this.bersihkanSemuaInput();
      this.kirimHud();
    }
  }

  public lanjutkan(): void {
    if (this.status === 'JEDA') {
      this.status = 'BERMAIN';
      this.kirimHud();
    }
  }

  public ambilStatus(): StatusGame {
    return this.status;
  }

  public kembaliKeMenuAwal(): void {
    this.audio.suaraKlik();
    this.renderer.bersihkanCache();
    this.level = buatDataLevelHutan();
    this.titikCheckpoint = { ...this.level.titikStart };
    this.adaCheckpointAktif = false;
    this.soalTerpenuhiZona.clear();
    this.cooldownPeti.clear();
    this.pemain = this.buatPemainAwal();
    this.partikel = [];
    this.bolaApi = [];
    this.pesanInfo = null;
    this.transisiFase = 'none';
    this.transisiOpasitas = 0;
    this.status = 'AWAL';
    this.perluGambarUlang = true;
    this.bersihkanSemuaInput();
    this.sesuaikanKameraLangsung();
    this.kirimHud();
  }

  public toggleSuara(): void {
    this.audio.bukaKunci();
    this.audio.aturAktif(!this.audio.apakahAktif());
    if (this.audio.apakahAktif()) {
      this.audio.suaraKlik();
    }
    this.kirimHud();
  }

  public toggleModeGelap(): void {
    this.audio.suaraKlik();
    this.modeGelap = !this.modeGelap;
    this.renderer.bersihkanCache();
    this.perluGambarUlang = true;
    this.kirimHud();
  }

  public toggleLayarPenuh(wadah: HTMLElement): void {
    this.audio.suaraKlik();
    if (!document.fullscreenElement) {
      wadah.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  public aturTombolSentuh(
    aksi: 'kiri' | 'kanan' | 'lompat' | 'bawah',
    ditekan: boolean
  ): void {
    this.audio.bukaKunci();
    if (ditekan) {
      if (aksi === 'lompat' && !this.tombolSentuhAktif.has('lompat')) {
        this.input.lompatBaruDitekan = true;
      }
      this.tombolSentuhAktif.add(aksi);
    } else {
      this.tombolSentuhAktif.delete(aksi);
    }
    this.sinkronkanInputGabungan();
  }

  private padaKeyDown(e: KeyboardEvent): void {
    if (this.status === 'SOAL' || this.status === 'TRANSISI') return;

    if (
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
        ' ',
      ].includes(e.key) ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
      if (this.status === 'BERMAIN' || this.status === 'JEDA') {
        this.jedaAtauLanjut();
      }
      return;
    }

    if (this.status === 'AWAL' && (e.key === 'Enter' || e.code === 'Space')) {
      this.mulaiBermainDariAwal();
      return;
    }

    this.audio.bukaKunci();
    const kode = e.code;
    if (!this.tombolAktifKeyboard.has(kode)) {
      if (kode === 'Space' || kode === 'ArrowUp' || kode === 'KeyW') {
        this.input.lompatBaruDitekan = true;
      }
    }
    this.tombolAktifKeyboard.add(kode);
    this.sinkronkanInputGabungan();
  }

  private padaKeyUp(e: KeyboardEvent): void {
    this.tombolAktifKeyboard.delete(e.code);
    this.sinkronkanInputGabungan();
  }

  private bersihkanSemuaInput(): void {
    this.tombolAktifKeyboard.clear();
    this.tombolSentuhAktif.clear();
    this.input.kiri = false;
    this.input.kanan = false;
    this.input.lompatTahan = false;
    this.input.lompatBaruDitekan = false;
    this.input.bawah = false;
  }

  private sinkronkanInputGabungan(): void {
    const kb = this.tombolAktifKeyboard;
    const ts = this.tombolSentuhAktif;

    this.input.kiri =
      kb.has('ArrowLeft') || kb.has('KeyA') || ts.has('kiri');
    this.input.kanan =
      kb.has('ArrowRight') || kb.has('KeyD') || ts.has('kanan');
    this.input.lompatTahan =
      kb.has('Space') ||
      kb.has('ArrowUp') ||
      kb.has('KeyW') ||
      ts.has('lompat');
    this.input.bawah =
      kb.has('ArrowDown') || kb.has('KeyS') || ts.has('bawah');
  }

  private tampilkanPesanInfo(teks: string): void {
    this.pesanInfo = teks;
    this.pesanInfoTimer = 2.8;
    this.pesanInfoKey += 1;
    this.kirimHud();
  }

  private hitungTotalSoalZona(): number {
    return (
      this.level.peti.length +
      this.level.gerbang.length +
      this.level.checkpoint.length
    );
  }

  private apakahSemuaSoalZonaSelesai(): boolean {
    return this.soalTerpenuhiZona.size >= this.hitungTotalSoalZona();
  }

  private perbarui(dt: number): void {
    if (
      this.status === 'SOAL' ||
      this.status === 'JEDA' ||
      this.status === 'KALAH'
    ) {
      this.input.lompatBaruDitekan = false;
      return;
    }

    this.waktuAnimasi += dt;

    if (this.pesanInfoTimer > 0) {
      this.pesanInfoTimer = Math.max(0, this.pesanInfoTimer - dt);
      if (this.pesanInfoTimer === 0) {
        this.pesanInfo = null;
        this.kirimHud();
      }
    }

    if (this.status === 'TRANSISI') {
      const laju = this.reducedMotion ? 5 : 2.3;
      if (this.transisiFase === 'keluar') {
        this.transisiOpasitas = Math.min(1, this.transisiOpasitas + dt * laju);
        if (this.transisiOpasitas >= 1) {
          this.pindahKeZonaBerikutnya(this.tujuanTransisi);
          this.transisiFase = 'masuk';
        }
      } else if (this.transisiFase === 'masuk') {
        this.transisiOpasitas = Math.max(0, this.transisiOpasitas - dt * laju);
        if (this.transisiOpasitas <= 0) {
          this.transisiFase = 'none';
          this.status = 'BERMAIN';
          this.tampilkanPesanInfo(
            this.tujuanTransisi === 'kastil'
              ? 'Selamat datang di Zona 3: Kastil Naga! Kalahkan Bos Naga di ujung kastil!'
              : 'Selamat datang di Zona 2: Gua Kristal! Waspadai duri, lava, dan kelelawar.'
          );
          this.kirimHud();
        }
      }
      return;
    }

    if (this.status === 'AWAL') {
      const skala = this.tinggiLayar / KONSTANTA_GAME.TINGGI_DUNIA_DASAR;
      const lebarLogis = this.lebarLayar / skala;
      const maksKamX = Math.max(0, this.level.lebarDunia - lebarLogis);
      const kecepatanPan = this.reducedMotion ? 0 : 1;
      this.kameraX =
        ((Math.sin(this.waktuAnimasi * 0.14 - Math.PI / 2) + 1) * 0.5) *
        Math.min(maksKamX, 1750) *
        kecepatanPan;
      this.kameraY =
        160 +
        ((Math.sin(this.waktuAnimasi * 0.21) + 1) * 0.5) *
          140 *
          kecepatanPan;
      return;
    }

    if (this.status !== 'BERMAIN') {
      if (this.status === 'MENANG') {
        this.perbaruiPartikel(dt);
      }
      this.input.lompatBaruDitekan = false;
      return;
    }

    if (this.cooldownFinish > 0) {
      this.cooldownFinish = Math.max(0, this.cooldownFinish - dt);
    }

    const detikSebelumnya = Math.floor(this.waktuMainDetik);
    this.waktuMainDetik += dt;
    if (Math.floor(this.waktuMainDetik) !== detikSebelumnya) {
      this.kirimHud();
    }

    if (this.tampilPetunjuk) {
      this.waktuPetunjuk += dt;
      if (this.waktuPetunjuk >= 6.5) {
        this.tampilPetunjuk = false;
        this.kirimHud();
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.perbaruiPartikel(dt);
      return;
    }

    this.perbaruiPemain(dt);
    if (this.status !== 'BERMAIN') return;

    this.perbaruiMusuhDanKelelawar(dt);
    if (this.status !== 'BERMAIN') return;

    this.perbaruiPetiDanGerbang(dt);
    if (this.status !== 'BERMAIN') return;

    this.perbaruiCheckpoint(dt);
    if (this.status !== 'BERMAIN') return;

    this.perbaruiBosNaga(dt);
    if (this.status !== 'BERMAIN') return;

    this.cekKoinDanFinish();
    this.perbaruiPartikel(dt);
    this.perbaruiKamera(dt);

    this.input.lompatBaruDitekan = false;
  }

  private perbaruiPemain(dt: number): void {
    const p = this.pemain;

    if (p.kebalTimer > 0) {
      p.kebalTimer = Math.max(0, p.kebalTimer - dt);
    }
    if (p.abaikanPlatformTipisTimer > 0) {
      p.abaikanPlatformTipisTimer = Math.max(
        0,
        p.abaikanPlatformTipisTimer - dt
      );
    }

    p.skalaX += (1 - p.skalaX) * Math.min(1, dt * 15);
    p.skalaY += (1 - p.skalaY) * Math.min(1, dt * 15);

    if (p.diTanah) {
      p.coyoteTimer = KONSTANTA_GAME.COYOTE_TIME;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.lompatBaruDitekan) {
      p.jumpBufferTimer = KONSTANTA_GAME.JUMP_BUFFER;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    p.sedangMenunduk = p.diTanah && this.input.bawah;

    if (
      p.diTanah &&
      p.diPlatformTipis &&
      this.input.bawah &&
      this.input.lompatBaruDitekan
    ) {
      p.abaikanPlatformTipisTimer = 0.25;
      p.diTanah = false;
      p.diPlatformTipis = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.vy = 135;
      p.y += 4;
      this.buatPartikelDebu(p.x + p.w / 2, p.y + p.h, 4);
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !this.input.bawah) {
      p.vy = KONSTANTA_GAME.KECEPATAN_LOMPAT;
      p.diTanah = false;
      p.diPlatformTipis = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.menahanLompat = true;
      p.skalaX = 0.8;
      p.skalaY = 1.24;
      this.audio.suaraLompat();
      this.buatPartikelDebu(p.x + p.w / 2, p.y + p.h, 5);
    }

    if (!this.input.lompatTahan && p.menahanLompat && p.vy < -170) {
      p.vy *= KONSTANTA_GAME.POTONG_LOMPAT_FAKTOR;
      p.menahanLompat = false;
    }
    if (p.vy >= 0) {
      p.menahanLompat = false;
    }

    let arahInput = 0;
    if (this.input.kiri) arahInput -= 1;
    if (this.input.kanan) arahInput += 1;

    if (arahInput !== 0 && !p.sedangMenunduk) {
      p.arah = arahInput as 1 | -1;
      const aksel = p.diTanah
        ? KONSTANTA_GAME.AKSELERASI_TANAH
        : KONSTANTA_GAME.AKSELERASI_UDARA;
      p.vx += arahInput * aksel * dt;
      const maks = KONSTANTA_GAME.KECEPATAN_JALAN;
      if (Math.abs(p.vx) > maks) {
        p.vx = Math.sign(p.vx) * maks;
      }
    } else {
      const gesekan = p.diTanah
        ? KONSTANTA_GAME.GESEKAN_TANAH
        : KONSTANTA_GAME.GESEKAN_TANAH * 0.45;
      if (Math.abs(p.vx) <= gesekan * dt) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * gesekan * dt;
      }
    }

    p.vy = Math.min(
      KONSTANTA_GAME.KECEPATAN_JATUH_MAKS,
      p.vy + KONSTANTA_GAME.GRAVITASI * dt
    );

    // 1. Gerak Horizontal & Tabrakan X
    p.x += p.vx * dt;
    if (p.x < 0) {
      p.x = 0;
      p.vx = 0;
    }
    if (p.x + p.w > this.level.lebarDunia) {
      p.x = this.level.lebarDunia - p.w;
      p.vx = 0;
    }

    for (const plat of this.level.platform) {
      if (plat.tipis) continue;
      if (
        this.tumpangTindih(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)
      ) {
        if (p.vx > 0) {
          p.x = plat.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w;
          p.vx = 0;
        }
      }
    }

    // Tabrakan horizontal dengan Gerbang Soal tertutup
    for (const gb of this.level.gerbang) {
      if (gb.terbuka) continue;
      if (this.tumpangTindih(p.x, p.y, p.w, p.h, gb.x, gb.y, gb.w, gb.h)) {
        if (p.vx > 0) {
          p.x = gb.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = gb.x + gb.w;
          p.vx = 0;
        } else {
          p.x = gb.x - p.w;
        }
        if (gb.cooldownSentuh <= 0) {
          if (gb.prasyaratId && !this.soalTerpenuhiZona.has(gb.prasyaratId)) {
            gb.cooldownSentuh = 1.1;
            this.audio.suaraTerkunci();
            this.tampilkanPesanInfo(
              `${gb.namaGerbang} terkunci! ${gb.prasyaratTeks ?? 'Selesaikan barang soal sebelumnya dulu!'}`
            );
          } else {
            this.picuGerbangSoal(gb.id);
            return;
          }
        }
      }
    }

    // 2. Gerak Vertikal & Tabrakan Y
    const sebelumnyaDiTanah = p.diTanah;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.diTanah = false;
    p.diPlatformTipis = false;

    for (const plat of this.level.platform) {
      if (plat.tipis) {
        if (
          p.abaikanPlatformTipisTimer <= 0 &&
          p.vy >= 0 &&
          prevBottom <= plat.y + 10 &&
          p.x + p.w > plat.x + 2 &&
          p.x < plat.x + plat.w - 2 &&
          p.y + p.h >= plat.y &&
          p.y + p.h <= plat.y + plat.h + 12
        ) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.diTanah = true;
          p.diPlatformTipis = true;
        }
      } else {
        if (
          this.tumpangTindih(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)
        ) {
          if (p.vy >= 0) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.diTanah = true;
          } else if (p.vy < 0) {
            p.y = plat.y + plat.h;
            p.vy = 0;
          }
        }
      }
    }

    if (!sebelumnyaDiTanah && p.diTanah) {
      p.skalaX = 1.22;
      p.skalaY = 0.78;
      this.buatPartikelDebu(p.x + p.w / 2, p.y + p.h, 6);
    }

    if (p.diTanah && Math.abs(p.vx) > 35 && !p.sedangMenunduk) {
      const faseSebelumnya = p.faseGerak;
      p.faseGerak += dt * 14;
      p.waktuDiam = 0;
      if (
        Math.floor(faseSebelumnya / Math.PI) !==
        Math.floor(p.faseGerak / Math.PI)
      ) {
        this.buatPartikelDebu(p.x + p.w / 2, p.y + p.h, 2);
      }
    } else {
      p.waktuDiam += dt;
    }

    // Cek Duri (Zona Gua)
    if (p.kebalTimer <= 0) {
      for (const d of this.level.duri) {
        if (
          this.tumpangTindih(
            p.x + 4,
            p.y + 4,
            p.w - 8,
            p.h - 4,
            d.x + 5,
            d.y + 6,
            d.w - 10,
            d.h - 6
          )
        ) {
          this.terkenaRintangan(false);
          return;
        }
      }
    }

    // Cek Jatuh ke Air atau Lava
    for (const air of this.level.jurangAir) {
      if (
        p.x + p.w * 0.7 > air.x &&
        p.x + p.w * 0.3 < air.x + air.w &&
        p.y + p.h > air.y + 18
      ) {
        this.terkenaRintangan(true);
        return;
      }
    }
    if (p.y > this.level.batasJatuh) {
      this.terkenaRintangan(true);
    }
  }

  private perbaruiMusuhDanKelelawar(dt: number): void {
    const p = this.pemain;
    const tinggiHitboxPemain = p.sedangMenunduk ? p.h * 0.72 : p.h;
    const yHitboxPemain = p.y + p.h - tinggiHitboxPemain;

    for (const m of this.level.musuh) {
      if (!m.hidup) {
        if (m.timerGepeng > 0) {
          m.timerGepeng = Math.max(0, m.timerGepeng - dt);
        }
        continue;
      }

      m.x += m.arah * m.kecepatan * dt;
      m.faseJalan += dt * 9;

      if (m.x <= m.batasKiri) {
        m.x = m.batasKiri;
        m.arah = 1;
      } else if (m.x + m.w >= m.batasKanan) {
        m.x = m.batasKanan - m.w;
        m.arah = -1;
      }

      if (
        this.tumpangTindih(
          p.x + 3,
          yHitboxPemain + 3,
          p.w - 6,
          tinggiHitboxPemain - 4,
          m.x + 3,
          m.y + 4,
          m.w - 6,
          m.h - 4
        )
      ) {
        const kakiPemain = p.y + p.h;
        if (p.vy > 0 && kakiPemain <= m.y + m.h * 0.62) {
          m.hidup = false;
          m.timerGepeng = 0.38;
          p.vy = KONSTANTA_GAME.KECEPATAN_PANTUL_INJAK;
          p.skalaX = 1.18;
          p.skalaY = 0.82;
          this.skor += KONSTANTA_GAME.SKOR_MUSUH;
          this.hitstopTimer = 0.04;
          this.picuShake(4, 0.14);
          this.audio.suaraInjakMusuh();
          this.buatPartikelPoof(m.x + m.w / 2, m.y + m.h / 2);
          this.kirimHud();
        } else if (p.kebalTimer <= 0) {
          this.terkenaRintangan(false);
          return;
        }
      }
    }

    // Kelelawar terbang gelombang sinus (kena = nyawa -1)
    for (const kel of this.level.kelelawar) {
      kel.x =
        kel.awalX +
        Math.sin(this.waktuAnimasi * kel.kecepatan + kel.fase) * kel.jarakX;
      kel.y =
        kel.awalY +
        Math.cos(this.waktuAnimasi * kel.kecepatan * 1.4 + kel.fase) *
          kel.amplitudoY;

      if (
        p.kebalTimer <= 0 &&
        this.tumpangTindih(
          p.x + 4,
          yHitboxPemain + 4,
          p.w - 8,
          tinggiHitboxPemain - 6,
          kel.x - 16,
          kel.y - 12,
          32,
          24
        )
      ) {
        this.terkenaRintangan(false);
        return;
      }
    }
  }

  private perbaruiPetiDanGerbang(dt: number): void {
    const p = this.pemain;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    for (const peti of this.level.peti) {
      if (peti.timerGetar > 0) {
        peti.timerGetar = Math.max(0, peti.timerGetar - dt);
      }
      if (peti.timerBuka > 0) {
        peti.timerBuka = Math.max(0, peti.timerBuka - dt);
      }
      const sisaCooldown = this.cooldownPeti.get(peti.id) ?? 0;
      if (sisaCooldown > 0) {
        this.cooldownPeti.set(peti.id, Math.max(0, sisaCooldown - dt));
      }

      if (
        peti.status === 'tertutup' &&
        (this.cooldownPeti.get(peti.id) ?? 0) <= 0 &&
        Math.abs(px - peti.x) < 38 &&
        Math.abs(py - (peti.y - 20)) < 42
      ) {
        if (peti.prasyaratId && !this.soalTerpenuhiZona.has(peti.prasyaratId)) {
          this.cooldownPeti.set(peti.id, 1.4);
          peti.timerGetar = 0.35;
          this.audio.suaraTerkunci();
          this.tampilkanPesanInfo(
            `${peti.namaBarang} terkunci! ${peti.prasyaratTeks ?? 'Selesaikan barang sebelumnya dulu!'}`
          );
          return;
        }
        this.picuPetiSoal(peti.id);
        return;
      }
    }

    for (const gb of this.level.gerbang) {
      if (gb.cooldownSentuh > 0) {
        gb.cooldownSentuh = Math.max(0, gb.cooldownSentuh - dt);
      }
      if (gb.terbuka && gb.progressBuka < 1) {
        gb.progressBuka = Math.min(1, gb.progressBuka + dt * 2.8);
      }
    }
  }

  private perbaruiCheckpoint(dt: number): void {
    const p = this.pemain;
    for (const cp of this.level.checkpoint) {
      if (cp.cooldownSentuh > 0) {
        cp.cooldownSentuh = Math.max(0, cp.cooldownSentuh - dt);
      }
      if (cp.aktif && cp.tinggiBendera < 1) {
        cp.tinggiBendera = Math.min(1, cp.tinggiBendera + dt * 3.5);
      }

      if (
        !cp.aktif &&
        cp.cooldownSentuh <= 0 &&
        Math.abs(p.x + p.w / 2 - cp.x) < 34 &&
        Math.abs(p.y + p.h - cp.y) < 82
      ) {
        if (cp.prasyaratId && !this.soalTerpenuhiZona.has(cp.prasyaratId)) {
          cp.cooldownSentuh = 1.4;
          this.audio.suaraTerkunci();
          this.tampilkanPesanInfo(
            `${cp.namaPos} terkunci! ${cp.prasyaratTeks ?? 'Selesaikan barang sebelumnya dulu!'}`
          );
          return;
        }
        this.picuCheckpointSoal(cp.id);
        return;
      }
    }
  }

  private perbaruiBosNaga(dt: number): void {
    const bos = this.level.bosNaga;
    if (!bos || bos.dikalahkan) return;

    if (bos.timerTerkena > 0) {
      bos.timerTerkena = Math.max(0, bos.timerTerkena - dt);
    }
    if (bos.timerSerang > 0) {
      bos.timerSerang = Math.max(0, bos.timerSerang - dt);
    }
    if (bos.cooldownSentuh > 0) {
      bos.cooldownSentuh = Math.max(0, bos.cooldownSentuh - dt);
    }

    const p = this.pemain;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    if (!bos.aktif && px >= bos.arenaMulaiX) {
      bos.aktif = true;
      this.tampilkanPesanInfo(
        'Bos Naga muncul! Sentuh Kristal Serang biru dan jawab 5 soal untuk mengalahkannya!'
      );
      this.kirimHud();
    }

    // Update bola api yang terbang di arena
    for (let i = this.bolaApi.length - 1; i >= 0; i--) {
      const api = this.bolaApi[i];
      api.x += api.vx * dt;
      api.y += api.vy * dt;

      if (api.x < bos.arenaMulaiX - 240) {
        this.bolaApi.splice(i, 1);
        continue;
      }

      if (
        p.kebalTimer <= 0 &&
        this.tumpangTindih(
          p.x + 4,
          p.y + 4,
          p.w - 8,
          p.h - 6,
          api.x - api.radius * 0.8,
          api.y - api.radius * 0.8,
          api.radius * 1.6,
          api.radius * 1.6
        )
      ) {
        this.bolaApi.splice(i, 1);
        this.terkenaRintangan(false);
        return;
      }
    }

    if (!bos.aktif) return;

    // Bos Naga meluncurkan bola api berkala
    bos.cooldownApi -= dt;
    if (bos.cooldownApi <= 0 && this.bolaApi.length < 2) {
      const tinggiRendah = bos.hp % 2 === 0 ? -92 : -36;
      this.bolaApi.push({
        x: bos.x - 58,
        y: bos.lantaiY + tinggiRendah,
        vx: -235,
        vy: 0,
        radius: 13,
      });
      bos.timerSerang = 0.45;
      bos.cooldownApi = 2.9;
    }

    // Cek pemain menyentuh Kristal Serang untuk menjawab soal serangan
    if (
      bos.cooldownSentuh <= 0 &&
      Math.abs(px - bos.kristalX) < 34 &&
      Math.abs(py - bos.kristalY) < 42
    ) {
      if (!this.apakahSemuaSoalZonaSelesai()) {
        bos.cooldownSentuh = 1.4;
        this.audio.suaraTerkunci();
        this.tampilkanPesanInfo(
          'Selesaikan semua soal di jalur kastil sebelum menyerang Bos Naga!'
        );
        return;
      }
      this.picuSoalBosNaga();
      return;
    }

    // Tabrakan langsung dengan tubuh Bos Naga
    if (
      p.kebalTimer <= 0 &&
      this.tumpangTindih(
        p.x + 4,
        p.y + 4,
        p.w - 8,
        p.h - 6,
        bos.x - 42,
        bos.y - 125,
        84,
        120
      )
    ) {
      this.terkenaRintangan(false);
    }
  }

  private picuSoalBosNaga(): void {
    const bos = this.level.bosNaga;
    if (!bos || bos.dikalahkan) return;

    const ronde = bos.maxHp - bos.hp + 1;
    const labelBos = `Bos Naga · Serangan ${ronde}/${bos.maxHp}`;
    const soal = this.bankSoal.ambilBerikutnya();
    if (!soal || !this.pemanggilSoal) {
      this.serangBosNagaBerhasil();
      return;
    }

    this.status = 'SOAL';
    this.bersihkanSemuaInput();
    this.kirimHud();

    this.pemanggilSoal(soal, labelBos, (jawabanBenar, indeksPilihan) => {
      this.bolaApi = [];
      bos.cooldownApi = 1.85;
      if (jawabanBenar) {
        this.benar += 1;
        this.serangBosNagaBerhasil();
        this.status = 'BERMAIN';
      } else {
        this.salah += 1;
        this.riwayatSalah.push({
          soal,
          jawabanPemain: indeksPilihan,
          konteks: labelBos,
        });
        bos.timerSerang = 0.7;
        bos.cooldownSentuh = 1.6;
        this.nyawa = Math.max(0, this.nyawa - 1);
        this.denyutNyawaKey += 1;
        this.pemain.kebalTimer = 1.3;
        if (this.nyawa <= 0) {
          this.status = 'KALAH';
          this.audio.suaraGameOver();
        } else {
          this.status = 'BERMAIN';
        }
      }
      this.kirimHud();
    });
  }

  private serangBosNagaBerhasil(): void {
    const bos = this.level.bosNaga;
    if (!bos || bos.dikalahkan) return;

    bos.hp = Math.max(0, bos.hp - 1);
    bos.timerTerkena = 0.65;
    bos.cooldownSentuh = 0.85;
    this.skor += KONSTANTA_GAME.SKOR_BOS_SERANG;
    this.hitstopTimer = KONSTANTA_GAME.HITSTOP_RINGAN;
    this.picuShake(6, 0.22);
    this.audio.suaraInjakMusuh();
    this.buatPartikelKilau(bos.x - 10, bos.y - 78, 18);

    // Pindahkan Kristal Serang bergantian agar pemain bergerak di arena
    const [kiriX, kananX] = bos.kristalPosisiAlternatifX;
    bos.kristalX = bos.kristalX === kiriX ? kananX : kiriX;

    if (bos.hp <= 0) {
      bos.dikalahkan = true;
      this.skor += KONSTANTA_GAME.SKOR_BOS_KALAH;
      this.audio.suaraGerbangTerbuka();
      this.buatPartikelBintang(bos.x, bos.y - 80, 26);
      this.tampilkanPesanInfo(
        'Bos Naga kalah! Ambil Peti Emas dan capai bendera FINISH!'
      );
    } else {
      this.tampilkanPesanInfo(
        `Serangan telak! Sisa HP Bos Naga: ${bos.hp}/${bos.maxHp}`
      );
    }
    this.kirimHud();
  }

  private picuPetiSoal(petiId: string): void {
    const peti = this.level.peti.find((item) => item.id === petiId);
    if (!peti || peti.status !== 'tertutup') return;

    const soal = this.bankSoal.ambilBerikutnya();
    if (!soal || !this.pemanggilSoal) {
      this.selesaikanPeti(peti.id);
      return;
    }

    this.status = 'SOAL';
    this.bersihkanSemuaInput();
    this.kirimHud();

    this.pemanggilSoal(soal, peti.namaBarang, (jawabanBenar, indeksPilihan) => {
      if (jawabanBenar) {
        this.benar += 1;
        this.selesaikanPeti(peti.id);
        this.status = 'BERMAIN';
      } else {
        this.salah += 1;
        this.riwayatSalah.push({
          soal,
          jawabanPemain: indeksPilihan,
          konteks: peti.namaBarang,
        });
        peti.timerGetar = 0.45;
        this.cooldownPeti.set(peti.id, 1.5);
        this.nyawa = Math.max(0, this.nyawa - 1);
        this.denyutNyawaKey += 1;
        this.pemain.kebalTimer = 1.2;
        if (this.nyawa <= 0) {
          this.status = 'KALAH';
          this.audio.suaraGameOver();
        } else {
          this.status = 'BERMAIN';
        }
      }
      this.kirimHud();
    });
  }

  private selesaikanPeti(petiId: string): void {
    const peti = this.level.peti.find((item) => item.id === petiId);
    if (!peti) return;
    peti.status = 'terbuka';
    peti.timerBuka = 0.9;
    this.soalTerpenuhiZona.add(peti.id);
    this.koinTerkumpul += KONSTANTA_GAME.BONUS_KOIN_PETI;
    this.skor += KONSTANTA_GAME.SKOR_PETI_BENAR;
    this.goyangKoinKey += 1;
    this.audio.suaraKoin();
    this.buatPartikelKilau(peti.x, peti.y - 28, 14);
    this.umumPembukaanPrasyarat(peti.id);
    this.kirimHud();
  }

  private picuCheckpointSoal(cpId: string): void {
    const cp = this.level.checkpoint.find((item) => item.id === cpId);
    if (!cp || cp.aktif) return;

    const soal = this.bankSoal.ambilBerikutnya();
    if (!soal || !this.pemanggilSoal) {
      this.aktifkanCheckpoint(cp.id);
      return;
    }

    this.status = 'SOAL';
    this.bersihkanSemuaInput();
    this.kirimHud();

    this.pemanggilSoal(soal, cp.namaPos, (jawabanBenar, indeksPilihan) => {
      if (jawabanBenar) {
        this.benar += 1;
        this.aktifkanCheckpoint(cp.id);
        this.status = 'BERMAIN';
      } else {
        this.salah += 1;
        this.riwayatSalah.push({
          soal,
          jawabanPemain: indeksPilihan,
          konteks: cp.namaPos,
        });
        cp.cooldownSentuh = 1.6;
        this.nyawa = Math.max(0, this.nyawa - 1);
        this.denyutNyawaKey += 1;
        this.pemain.kebalTimer = 1.2;
        if (this.nyawa <= 0) {
          this.status = 'KALAH';
          this.audio.suaraGameOver();
        } else {
          this.status = 'BERMAIN';
        }
      }
      this.kirimHud();
    });
  }

  private aktifkanCheckpoint(cpId: string): void {
    const cp = this.level.checkpoint.find((item) => item.id === cpId);
    if (!cp) return;
    cp.aktif = true;
    this.soalTerpenuhiZona.add(cp.id);
    this.adaCheckpointAktif = true;
    this.titikCheckpoint = {
      x: cp.x - this.pemain.w / 2,
      y: cp.y - this.pemain.h - 6,
    };
    this.skor += KONSTANTA_GAME.SKOR_CHECKPOINT;
    this.audio.suaraCheckpoint();
    this.buatPartikelBintang(cp.x, cp.y - 68, 12);
    this.umumPembukaanPrasyarat(cp.id);
    this.kirimHud();
  }

  private picuGerbangSoal(gbId: string): void {
    const gb = this.level.gerbang.find((item) => item.id === gbId);
    if (!gb || gb.terbuka) return;

    const soal = this.bankSoal.ambilBerikutnya();
    if (!soal || !this.pemanggilSoal) {
      this.bukaGerbang(gb.id);
      return;
    }

    this.status = 'SOAL';
    this.bersihkanSemuaInput();
    this.kirimHud();

    this.pemanggilSoal(soal, gb.namaGerbang, (jawabanBenar, indeksPilihan) => {
      if (jawabanBenar) {
        this.benar += 1;
        this.bukaGerbang(gb.id);
        this.status = 'BERMAIN';
      } else {
        this.salah += 1;
        this.riwayatSalah.push({
          soal,
          jawabanPemain: indeksPilihan,
          konteks: gb.namaGerbang,
        });
        gb.cooldownSentuh = 1.4;
        this.pemain.x = gb.x - this.pemain.w - 14;
        this.pemain.vx = 0;
        this.nyawa = Math.max(0, this.nyawa - 1);
        this.denyutNyawaKey += 1;
        this.pemain.kebalTimer = 1.2;
        if (this.nyawa <= 0) {
          this.status = 'KALAH';
          this.audio.suaraGameOver();
        } else {
          this.status = 'BERMAIN';
        }
      }
      this.kirimHud();
    });
  }

  private bukaGerbang(gbId: string): void {
    const gb = this.level.gerbang.find((item) => item.id === gbId);
    if (!gb) return;
    gb.terbuka = true;
    this.soalTerpenuhiZona.add(gb.id);
    this.skor += KONSTANTA_GAME.SKOR_GERBANG_BENAR;
    this.audio.suaraGerbangTerbuka();
    this.buatPartikelKilau(gb.x + gb.w / 2, gb.y + gb.h / 2, 14);
    this.umumPembukaanPrasyarat(gb.id);
    this.kirimHud();
  }

  /**
   * Memberi tahu pemain bila benda soal yang baru diselesaikan membuka kunci benda lain.
   */
  private umumPembukaanPrasyarat(sumberId: string): void {
    const daftarTerbuka: string[] = [];
    for (const p of this.level.peti) {
      if (p.prasyaratId === sumberId) daftarTerbuka.push(p.namaBarang);
    }
    for (const g of this.level.gerbang) {
      if (g.prasyaratId === sumberId) daftarTerbuka.push(g.namaGerbang);
    }
    for (const c of this.level.checkpoint) {
      if (c.prasyaratId === sumberId) daftarTerbuka.push(c.namaPos);
    }

    if (daftarTerbuka.length > 0) {
      this.tampilkanPesanInfo(
        `Kunci ${daftarTerbuka.join(', ')} telah terbuka!`
      );
    } else if (this.apakahSemuaSoalZonaSelesai()) {
      if (this.level.finish.tujuanZona === 'gua') {
        this.tampilkanPesanInfo('Semua soal Hutan selesai! Masuk ke Pintu Gua!');
      } else if (this.level.finish.tujuanZona === 'kastil') {
        this.tampilkanPesanInfo(
          'Semua soal Gua selesai! Masuk ke Gerbang Kastil!'
        );
      } else {
        this.tampilkanPesanInfo(
          'Semua rintangan jalur selesai! Hadapi Bos Naga di depan!'
        );
      }
    }
  }

  private cekKoinDanFinish(): void {
    const p = this.pemain;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    for (const k of this.level.koin) {
      if (k.diambil) continue;
      const dx = cx - k.x;
      const dy = cy - k.y;
      if (dx * dx + dy * dy < 32 * 32) {
        k.diambil = true;
        this.koinTerkumpul += 1;
        this.skor += KONSTANTA_GAME.SKOR_KOIN;
        this.goyangKoinKey += 1;
        this.audio.suaraKoin();
        this.buatPartikelKilau(k.x, k.y, 8);
        this.kirimHud();
      }
    }

    const fin = this.level.finish;
    if (
      Math.abs(cx - fin.x) < fin.lebarLantai * 0.45 &&
      Math.abs(p.y + p.h - fin.y) < 84
    ) {
      if (!this.apakahSemuaSoalZonaSelesai()) {
        if (this.cooldownFinish <= 0) {
          this.cooldownFinish = 1.6;
          this.audio.suaraTerkunci();
          this.tampilkanPesanInfo(
            `Selesaikan semua soal di zona ini dulu (${this.soalTerpenuhiZona.size}/${this.hitungTotalSoalZona()})!`
          );
        }
        return;
      }

      if (this.level.bosNaga && !this.level.bosNaga.dikalahkan) {
        if (this.cooldownFinish <= 0) {
          this.cooldownFinish = 1.6;
          this.audio.suaraTerkunci();
          this.tampilkanPesanInfo(
            `Kalahkan Bos Naga dulu (sisa HP ${this.level.bosNaga.hp}/${this.level.bosNaga.maxHp})!`
          );
        }
        return;
      }

      if (fin.tujuanZona === 'gua' || fin.tujuanZona === 'kastil') {
        this.status = 'TRANSISI';
        this.tujuanTransisi = fin.tujuanZona;
        this.transisiFase = 'keluar';
        this.transisiOpasitas = 0;
        this.skor += KONSTANTA_GAME.SKOR_FINISH;
        this.audio.suaraTransisiZona();
        this.bersihkanSemuaInput();
        this.kirimHud();
        return;
      }

      this.status = 'MENANG';
      this.skor += KONSTANTA_GAME.SKOR_FINISH;
      this.audio.suaraMenang();
      this.buatPartikelKonfeti(fin.x, fin.y - 60, 48);
      this.bersihkanSemuaInput();
      this.kirimHud();

      if (this.onSelesai) {
        this.onSelesai({
          benar: this.benar,
          salah: this.salah,
          koin: this.koinTerkumpul,
          skor: this.skor,
          waktuDetik: Math.floor(this.waktuMainDetik),
          nyawaTersisa: this.nyawa,
          riwayatSalah: [...this.riwayatSalah],
        });
      }
    }
  }

  private pindahKeZonaBerikutnya(tujuan: TipeZona): void {
    this.renderer.bersihkanCache();
    this.level =
      tujuan === 'kastil' ? buatDataLevelKastil() : buatDataLevelGua();
    this.titikCheckpoint = { ...this.level.titikStart };
    this.adaCheckpointAktif = false;
    this.soalTerpenuhiZona.clear();
    this.cooldownPeti.clear();
    this.partikel = [];
    this.bolaApi = [];
    this.pemain = this.buatPemainAwal();
    this.sesuaikanKameraLangsung();
    this.kirimHud();
  }

  private terkenaRintangan(jatuhKeJurang: boolean): void {
    this.nyawa = Math.max(0, this.nyawa - 1);
    this.denyutNyawaKey += 1;
    this.hitstopTimer = KONSTANTA_GAME.HITSTOP_RINGAN;
    this.picuShake(7, 0.22);
    this.audio.suaraKenaDamage();
    this.buatPartikelPoof(
      this.pemain.x + this.pemain.w / 2,
      this.pemain.y + this.pemain.h / 2
    );

    if (this.nyawa <= 0) {
      this.status = 'KALAH';
      this.audio.suaraGameOver();
      this.bersihkanSemuaInput();
      this.kirimHud();
      return;
    }

    this.pemain.x = this.titikCheckpoint.x;
    this.pemain.y = this.titikCheckpoint.y;
    this.pemain.vx = 0;
    this.pemain.vy = 0;
    this.pemain.kebalTimer = KONSTANTA_GAME.DURASI_KEBAL;
    this.pemain.abaikanPlatformTipisTimer = 0;
    this.bolaApi = [];
    if (this.level.bosNaga) {
      this.level.bosNaga.cooldownApi = 2.0;
    }
    if (jatuhKeJurang) {
      this.sesuaikanKameraLangsung();
    }
    this.kirimHud();
  }

  private perbaruiKamera(dt: number): void {
    const tinggiViewport = KONSTANTA_GAME.TINGGI_DUNIA_DASAR;
    const skala = this.tinggiLayar / tinggiViewport;
    const lebarLogis = this.lebarLayar / skala;

    const targetX = this.pemain.x + this.pemain.w / 2 - lebarLogis * 0.36;
    const maksKamX = Math.max(0, this.level.lebarDunia - lebarLogis);
    const terbatasiX = Math.max(0, Math.min(maksKamX, targetX));

    const targetY = this.pemain.y + this.pemain.h / 2 - tinggiViewport * 0.56;
    const maksKamY = Math.max(0, this.level.tinggiDunia - tinggiViewport);
    const terbatasiY = Math.max(0, Math.min(maksKamY, targetY));

    const faktor = 1 - Math.exp(-8.5 * dt);
    this.kameraX += (terbatasiX - this.kameraX) * faktor;
    this.kameraY += (terbatasiY - this.kameraY) * faktor;
  }

  private sesuaikanKameraLangsung(): void {
    const tinggiViewport = KONSTANTA_GAME.TINGGI_DUNIA_DASAR;
    const skala = this.tinggiLayar / tinggiViewport;
    const lebarLogis = this.lebarLayar / skala;

    const targetX = this.pemain.x + this.pemain.w / 2 - lebarLogis * 0.36;
    const maksKamX = Math.max(0, this.level.lebarDunia - lebarLogis);
    this.kameraX = Math.max(0, Math.min(maksKamX, targetX));

    const targetY = this.pemain.y + this.pemain.h / 2 - tinggiViewport * 0.56;
    const maksKamY = Math.max(0, this.level.tinggiDunia - tinggiViewport);
    this.kameraY = Math.max(0, Math.min(maksKamY, targetY));
  }

  private perbaruiPartikel(dt: number): void {
    for (let i = this.partikel.length - 1; i >= 0; i--) {
      const pt = this.partikel[i];
      pt.sisaHidup -= dt;
      if (pt.sisaHidup <= 0) {
        this.partikel.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravitasi * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotasi += pt.kecepatanRotasi * dt;
    }
  }

  private picuShake(intensitas: number, durasi: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensitas = intensitas;
    this.shakeTimer = durasi;
  }

  private buatPartikelDebu(x: number, y: number, jumlah: number): void {
    const maks = this.reducedMotion ? Math.min(2, jumlah) : jumlah;
    for (let i = 0; i < maks; i++) {
      this.partikel.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 2,
        vx: (Math.random() - 0.5) * 90,
        vy: -25 - Math.random() * 55,
        ukuran: 3.5 + Math.random() * 3.5,
        warna: 'rgba(255, 248, 232, 0.85)',
        sisaHidup: 0.35 + Math.random() * 0.15,
        umurTotal: 0.5,
        bentuk: 'debu',
        rotasi: 0,
        kecepatanRotasi: 0,
        gravitasi: 80,
      });
    }
  }

  private buatPartikelKilau(x: number, y: number, jumlah: number): void {
    const maks = this.reducedMotion ? 3 : jumlah;
    for (let i = 0; i < maks; i++) {
      const ang = (i / maks) * Math.PI * 2 + Math.random() * 0.4;
      const kec = 80 + Math.random() * 110;
      this.partikel.push({
        x,
        y,
        vx: Math.cos(ang) * kec,
        vy: Math.sin(ang) * kec - 30,
        ukuran: 5 + Math.random() * 3,
        warna: i % 2 === 0 ? '#FFE96B' : '#FFFFFF',
        sisaHidup: 0.45,
        umurTotal: 0.45,
        bentuk: 'bintang',
        rotasi: Math.random() * Math.PI,
        kecepatanRotasi: 5,
        gravitasi: 180,
      });
    }
  }

  private buatPartikelBintang(x: number, y: number, jumlah: number): void {
    const maks = this.reducedMotion ? 4 : jumlah;
    for (let i = 0; i < maks; i++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const kec = 95 + Math.random() * 145;
      this.partikel.push({
        x,
        y,
        vx: Math.cos(ang) * kec,
        vy: Math.sin(ang) * kec - 60,
        ukuran: 6 + Math.random() * 4,
        warna: i % 2 === 0 ? '#FFD447' : '#FF7EB3',
        sisaHidup: 0.65,
        umurTotal: 0.65,
        bentuk: 'bintang',
        rotasi: 0,
        kecepatanRotasi: 6,
        gravitasi: 260,
      });
    }
  }

  private buatPartikelPoof(x: number, y: number): void {
    const jumlah = this.reducedMotion ? 4 : 10;
    for (let i = 0; i < jumlah; i++) {
      const ang = (i / jumlah) * Math.PI * 2;
      const kec = 70 + Math.random() * 90;
      this.partikel.push({
        x,
        y,
        vx: Math.cos(ang) * kec,
        vy: Math.sin(ang) * kec - 20,
        ukuran: 6 + Math.random() * 4,
        warna: '#FFF8F0',
        outline: true,
        sisaHidup: 0.4,
        umurTotal: 0.4,
        bentuk: 'lingkaran',
        rotasi: 0,
        kecepatanRotasi: 0,
        gravitasi: 120,
      });
    }
  }

  private buatPartikelKonfeti(x: number, y: number, jumlah: number): void {
    const warnaKonfeti = [
      '#FF5C5C',
      '#FFD447',
      '#4ADE80',
      '#38BDF8',
      '#F472B6',
    ];
    const maks = this.reducedMotion ? 10 : jumlah;
    for (let i = 0; i < maks; i++) {
      this.partikel.push({
        x: x + (Math.random() - 0.5) * 90,
        y: y - Math.random() * 40,
        vx: (Math.random() - 0.5) * 340,
        vy: -220 - Math.random() * 260,
        ukuran: 5 + Math.random() * 3,
        warna: warnaKonfeti[i % warnaKonfeti.length],
        sisaHidup: 1.9 + Math.random() * 0.9,
        umurTotal: 2.8,
        bentuk: 'konfeti',
        rotasi: Math.random() * Math.PI * 2,
        kecepatanRotasi: (Math.random() - 0.5) * 10,
        gravitasi: 320,
      });
    }
  }

  private tumpangTindih(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private gambar(): void {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensitas;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensitas;
    }

    this.renderer.render(
      this.ctx,
      this.lebarLayar,
      this.tinggiLayar,
      this.dpr,
      this.level,
      this.pemain,
      this.partikel,
      this.bolaApi,
      this.kameraX,
      this.kameraY,
      this.waktuAnimasi,
      this.modeGelap,
      shakeX,
      shakeY,
      this.reducedMotion,
      {
        terpenuhi: this.soalTerpenuhiZona,
        semuaSoalZonaSelesai: this.apakahSemuaSoalZonaSelesai(),
      },
      this.transisiOpasitas
    );
  }

  private kirimHud(): void {
    const bos = this.level.bosNaga;
    this.onHudUpdate({
      status: this.status,
      zona: this.level.zona,
      nyawa: this.nyawa,
      nyawaMaks: KONSTANTA_GAME.NYAWA_MAKSIMAL,
      koin: this.koinTerkumpul,
      totalKoin: this.totalKoinPetualangan,
      skor: this.skor,
      benar: this.benar,
      salah: this.salah,
      soalSelesaiZona: this.soalTerpenuhiZona.size,
      totalSoalZona: this.hitungTotalSoalZona(),
      bosHp: bos ? bos.hp : 0,
      bosMaxHp: bos ? bos.maxHp : 5,
      bosTampil: Boolean(bos && bos.aktif && !bos.dikalahkan),
      namaLevel: this.level.namaLabel,
      waktuDetik: Math.floor(this.waktuMainDetik),
      modeGelap: this.modeGelap,
      suaraAktif: this.audio.apakahAktif(),
      layarPenuh: this.layarPenuh,
      tampilPetunjuk: this.tampilPetunjuk,
      denyutNyawaKey: this.denyutNyawaKey,
      goyangKoinKey: this.goyangKoinKey,
      bisaUlangCheckpoint: this.adaCheckpointAktif,
      pesanInfo: this.pesanInfo,
      pesanInfoKey: this.pesanInfoKey,
      riwayatSalah: this.riwayatSalah,
    });
  }

  public ambilConfigSoal(): ConfigSoal {
    return this.configSoal;
  }
}
