import { CONFIG } from './config';
import { EnginePlatformer } from './engine';
import { tampilkanSoal } from './soal-ui';
import { CallbackSelesaiGame, ConfigSoal, HudSnapshot } from './types';

function formatWaktu(totalDetik: number): string {
  const menit = Math.floor(totalDetik / 60);
  const detik = totalDetik % 60;
  return `${menit}:${detik < 10 ? '0' : ''}${detik}`;
}

function escapeHtml(teks: string): string {
  return teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buatSvgIkon(d: string, fill = 'currentColor', size = 20): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="#1F2A44" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

const IKON_HATI_PENUH = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 20.5s-7.5-4.7-9.5-9.2C1.1 8.1 2.9 4.5 6.4 4.1c2-.2 3.8.8 5.6 2.8 1.8-2 3.6-3 5.6-2.8 3.5.4 5.3 4 3.9 7.2-2 4.5-9.5 9.2-9.5 9.2z" fill="#FF4757" stroke="#1F2A44" stroke-width="2.3" stroke-linejoin="round"/>
  <ellipse cx="7.4" cy="8.2" rx="2" ry="1.1" transform="rotate(-30 7.4 8.2)" fill="#FFA8B2"/>
</svg>`;

const IKON_HATI_KOSONG = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 20.5s-7.5-4.7-9.5-9.2C1.1 8.1 2.9 4.5 6.4 4.1c2-.2 3.8.8 5.6 2.8 1.8-2 3.6-3 5.6-2.8 3.5.4 5.3 4 3.9 7.2-2 4.5-9.5 9.2-9.5 9.2z" fill="#DCE3EE" stroke="#1F2A44" stroke-width="2.3" stroke-linejoin="round"/>
</svg>`;

const IKON_KOIN_HUD = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="12" cy="12" r="9.5" fill="#FFD02E" stroke="#1F2A44" stroke-width="2.3"/>
  <circle cx="10.2" cy="9.5" r="3" fill="#FFF7B2" opacity="0.75"/>
  <line x1="12" y1="7.5" x2="12" y2="16.5" stroke="#B76E00" stroke-width="2.4" stroke-linecap="round"/>
</svg>`;

const IKON_BINTANG_HUD = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2L2.9 9.4l6.3-.9z" fill="#FFC833" stroke="#1F2A44" stroke-width="2.2" stroke-linejoin="round"/>
</svg>`;

const IKON_KUNCI_HUD = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="8" cy="14" r="5" fill="#7DD3FC" stroke="#1F2A44" stroke-width="2.3"/>
  <path d="M12 11l8-8m0 0v4m0-4h-4" stroke="#1F2A44" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const HURUF_OPSI = ['A', 'B', 'C', 'D'];

/**
 * Modul tunggal PlatformerGame.
 * Membungkus Zona Hutan, Gua, dan Kastil Naga, sistem soal berprasyarat,
 * HUD, kontrol sentuh, serta siap digabungkan ke platform lain via CONFIG & callback onSelesai.
 */
class PengendaliPlatformerGame {
  private wadah: HTMLElement | null = null;
  private engine: EnginePlatformer | null = null;
  private akarDom: HTMLDivElement | null = null;
  private tutupModalSoal: (() => void) | null = null;

  private elHudAtas: HTMLDivElement | null = null;
  private elPilNyawa: HTMLDivElement | null = null;
  private elPilKoin: HTMLDivElement | null = null;
  private elTeksKoin: HTMLSpanElement | null = null;
  private elTeksSkor: HTMLSpanElement | null = null;
  private elTeksSoalZona: HTMLSpanElement | null = null;
  private elTeksLevel: HTMLSpanElement | null = null;
  private elTeksWaktu: HTMLSpanElement | null = null;
  private elBtnSuara: HTMLButtonElement | null = null;
  private elBtnGelap: HTMLButtonElement | null = null;
  private elBtnLayarPenuh: HTMLButtonElement | null = null;
  private elPesanInfo: HTMLDivElement | null = null;
  private elBosHud: HTMLDivElement | null = null;
  private elBosBarIsi: HTMLDivElement | null = null;
  private elBosTeksHp: HTMLSpanElement | null = null;
  private elPetunjuk: HTMLDivElement | null = null;
  private elKontrolSentuh: HTMLDivElement | null = null;
  private elOverlayLayar: HTMLDivElement | null = null;
  private elOverlaySoal: HTMLDivElement | null = null;

  private lastDenyutKey = -1;
  private lastGoyangKey = -1;
  private lastPesanKey = -1;
  private lastStatus = '';
  private sentuhTerdeteksi = false;
  private handleTouchDetectBound: (() => void) | null = null;
  private handleResizeCheckBound: (() => void) | null = null;

  public mulai(
    configSoal: ConfigSoal = CONFIG,
    wadahElemen?: HTMLElement | null,
    onSelesai?: CallbackSelesaiGame
  ): void {
    this.berhenti();

    const targetWadah =
      wadahElemen ?? document.getElementById('root') ?? document.body;
    this.wadah = targetWadah;

    this.sentuhTerdeteksi =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia?.('(pointer: coarse)').matches ||
        window.innerWidth <= 900);

    this.bangunStrukturDom(targetWadah);

    const canvas = this.akarDom!.querySelector(
      '[data-pg-canvas]'
    ) as HTMLCanvasElement;

    this.engine = new EnginePlatformer(
      canvas,
      configSoal,
      (hud) => this.perbaruiUi(hud),
      (soal, konteks, selesaiCb) => {
        if (!this.elOverlaySoal) return;
        this.tutupModalSoal = tampilkanSoal(
          this.elOverlaySoal,
          soal,
          konteks,
          (benar, indeks) => {
            this.tutupModalSoal = null;
            selesaiCb(benar, indeks);
          },
          this.engine?.audio
        );
      },
      onSelesai
    );

    this.pasangEventUi();
    this.engine.pasang();
  }

  public berhenti(): void {
    if (this.tutupModalSoal) {
      this.tutupModalSoal();
      this.tutupModalSoal = null;
    }
    if (this.handleTouchDetectBound) {
      window.removeEventListener('touchstart', this.handleTouchDetectBound);
      this.handleTouchDetectBound = null;
    }
    if (this.handleResizeCheckBound) {
      window.removeEventListener('resize', this.handleResizeCheckBound);
      this.handleResizeCheckBound = null;
    }
    if (this.engine) {
      this.engine.lepas();
      this.engine = null;
    }
    if (this.akarDom && this.akarDom.parentNode) {
      this.akarDom.parentNode.removeChild(this.akarDom);
    }
    this.akarDom = null;
    this.wadah = null;
    this.lastDenyutKey = -1;
    this.lastGoyangKey = -1;
    this.lastPesanKey = -1;
    this.lastStatus = '';
  }

  /** Menjeda permainan jika sedang berjalan */
  public jeda(): void {
    this.engine?.jeda();
  }

  /** Melanjutkan permainan dari kondisi jeda */
  public lanjutkan(): void {
    this.engine?.lanjutkan();
  }

  /** Mengecek apakah instance game sedang terpasang */
  public apakahAktif(): boolean {
    return this.engine !== null;
  }

  /** Mengambil status permainan saat ini */
  public ambilStatus(): string {
    return this.engine?.ambilStatus() ?? 'TIDAK_AKTIF';
  }

  private bangunStrukturDom(targetWadah: HTMLElement): void {
    const root = document.createElement('div');
    root.className =
      'relative w-full h-full overflow-hidden select-none bg-[#1F2A44]';
    root.style.fontFamily = '"Nunito", "Poppins", sans-serif';

    root.innerHTML = `
      <canvas data-pg-canvas class="block w-full h-full"></canvas>

      <!-- HUD Utama -->
      <div data-pg-hud class="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4 opacity-0 transition-opacity duration-200">
        <div class="flex flex-wrap items-center gap-2 max-w-[68%]">
          <div data-pg-pil-nyawa class="flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)]"></div>

          <div data-pg-pil-koin class="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] font-extrabold text-sm sm:text-base">
            ${IKON_KOIN_HUD}
            <span data-pg-teks-koin class="tabular-nums">0 / 0</span>
          </div>

          <div class="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] font-extrabold text-sm sm:text-base">
            ${IKON_BINTANG_HUD}
            <span data-pg-teks-skor class="tabular-nums">0</span>
          </div>

          <!-- Pil Progres Soal Wajib di Zona Aktif -->
          <div class="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] font-extrabold text-sm sm:text-base">
            ${IKON_KUNCI_HUD}
            <span data-pg-teks-soal-zona class="tabular-nums">0/0</span>
          </div>

          <div class="hidden lg:flex items-center rounded-full bg-white/95 px-3.5 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] font-extrabold text-sm whitespace-nowrap">
            <span data-pg-teks-level>Z1 · Mudah · Hutan Ceria</span>
          </div>
        </div>

        <div class="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div class="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1F2A44" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">
              <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M9.5 2.5h5"/>
            </svg>
            <span data-pg-teks-waktu class="pg-font-mono font-extrabold text-sm sm:text-base">0:00</span>
          </div>

          <button type="button" data-pg-btn-suara title="Suara" aria-label="Suara" class="cursor-pointer w-10 h-10 flex items-center justify-center rounded-xl bg-white/95 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] hover:-translate-y-0.5 active:translate-y-0.5 transition-transform"></button>

          <button type="button" data-pg-btn-gelap title="Mode Gelap" aria-label="Mode Gelap" class="cursor-pointer w-10 h-10 flex items-center justify-center rounded-xl bg-white/95 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] hover:-translate-y-0.5 active:translate-y-0.5 transition-transform"></button>

          <button type="button" data-pg-btn-fullscreen title="Layar Penuh" aria-label="Layar Penuh" class="cursor-pointer hidden sm:flex w-10 h-10 items-center justify-center rounded-xl bg-white/95 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] hover:-translate-y-0.5 active:translate-y-0.5 transition-transform"></button>

          <button type="button" data-pg-btn-jeda class="cursor-pointer flex items-center gap-1.5 rounded-full bg-[#FFC2D9] hover:bg-[#FFB0CE] px-3.5 py-1.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_rgba(31,42,68,0.24)] text-[#1F2A44] font-black text-sm sm:text-base hover:-translate-y-0.5 active:translate-y-0.5 transition-transform">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#1F2A44" aria-hidden="true">
              <rect x="5" y="4" width="5" height="16" rx="1.8"/><rect x="14" y="4" width="5" height="16" rx="1.8"/>
            </svg>
            <span>Jeda</span>
          </button>
        </div>
      </div>

      <!-- Bilah HP Bos Naga (muncul di Arena Bos Zona 3) -->
      <div data-pg-bos-hud class="pointer-events-none hidden absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-1 rounded-2xl bg-white/95 border-[3px] border-[#1F2A44] shadow-[0_5px_0_rgba(31,42,68,0.28)] px-4 py-2 min-w-[230px] sm:min-w-[280px]">
        <div class="flex items-center justify-between w-full text-xs font-black text-[#991B1B]">
          <span>🐉 Bos Naga Kastil</span>
          <span data-pg-bos-teks class="pg-font-mono">5/5</span>
        </div>
        <div class="w-full h-3.5 rounded-full bg-[#FEE2E2] border-[2px] border-[#1F2A44] overflow-hidden">
          <div data-pg-bos-bar class="h-full bg-gradient-to-r from-[#EF4444] to-[#DC2626] transition-all duration-300" style="width: 100%"></div>
        </div>
      </div>

      <!-- Notifikasi Prasyarat / Pembukaan Kunci Mengambang -->
      <div data-pg-pesan-info class="pointer-events-none hidden absolute top-28 sm:top-32 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[#FFFBEB] border-[3px] border-[#1F2A44] shadow-[0_5px_0_rgba(31,42,68,0.28)] px-5 py-2 text-xs sm:text-sm font-black text-[#1F2A44] text-center max-w-[90%]"></div>

      <!-- Bar Petunjuk Kontrol Bawah Tengah -->
      <div data-pg-petunjuk class="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[#131D36]/80 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg transition-opacity duration-500 whitespace-nowrap opacity-0">
        Panah / WASD: Gerak · Spasi: Lompat (tahan = tinggi) · Bawah + Spasi: Turun Jembatan · Esc: Jeda
      </div>

      <!-- Kontrol Layar Sentuh Besar untuk HP Landscape -->
      <div data-pg-kontrol-sentuh class="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden items-end justify-between p-4 sm:p-5">
        <div class="pointer-events-auto flex items-center gap-3">
          <button type="button" data-pg-touch="kiri" aria-label="Jalan Kiri" class="w-[70px] h-[70px] rounded-2xl bg-white/55 active:bg-white/85 border-[3px] border-[#1F2A44]/85 shadow-[0_4px_0_rgba(31,42,68,0.28)] flex items-center justify-center text-[#1F2A44] active:scale-95 transition-transform">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <button type="button" data-pg-touch="kanan" aria-label="Jalan Kanan" class="w-[70px] h-[70px] rounded-2xl bg-white/55 active:bg-white/85 border-[3px] border-[#1F2A44]/85 shadow-[0_4px_0_rgba(31,42,68,0.28)] flex items-center justify-center text-[#1F2A44] active:scale-95 transition-transform">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>

        <div class="pointer-events-auto flex items-center gap-3">
          <button type="button" data-pg-touch="bawah" aria-label="Menunduk atau Turun" class="w-[68px] h-[68px] rounded-2xl bg-[#FFE08A]/70 active:bg-[#FFE08A]/95 border-[3px] border-[#1F2A44]/85 shadow-[0_4px_0_rgba(31,42,68,0.28)] flex items-center justify-center text-[#1F2A44] active:scale-95 transition-transform">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <button type="button" data-pg-touch="lompat" aria-label="Lompat" class="w-[76px] h-[76px] rounded-full bg-[#7BD34B]/80 active:bg-[#7BD34B] border-[3px] border-[#1F2A44]/90 shadow-[0_4px_0_rgba(31,42,68,0.3)] flex items-center justify-center text-[#1F2A44] active:scale-95 transition-transform">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>
          </button>
        </div>
      </div>

      <!-- Layer Modal (Layar Awal, Jeda, Game Over, Menang) -->
      <div data-pg-overlay class="absolute inset-0 z-30 flex items-center justify-center p-4"></div>

      <!-- Layer Modal Soal Terpisah -->
      <div data-pg-overlay-soal class="hidden"></div>
    `;

    targetWadah.appendChild(root);
    this.akarDom = root;

    this.elHudAtas = root.querySelector('[data-pg-hud]');
    this.elPilNyawa = root.querySelector('[data-pg-pil-nyawa]');
    this.elPilKoin = root.querySelector('[data-pg-pil-koin]');
    this.elTeksKoin = root.querySelector('[data-pg-teks-koin]');
    this.elTeksSkor = root.querySelector('[data-pg-teks-skor]');
    this.elTeksSoalZona = root.querySelector('[data-pg-teks-soal-zona]');
    this.elTeksLevel = root.querySelector('[data-pg-teks-level]');
    this.elTeksWaktu = root.querySelector('[data-pg-teks-waktu]');
    this.elBtnSuara = root.querySelector('[data-pg-btn-suara]');
    this.elBtnGelap = root.querySelector('[data-pg-btn-gelap]');
    this.elBtnLayarPenuh = root.querySelector('[data-pg-btn-fullscreen]');
    this.elPesanInfo = root.querySelector('[data-pg-pesan-info]');
    this.elBosHud = root.querySelector('[data-pg-bos-hud]');
    this.elBosBarIsi = root.querySelector('[data-pg-bos-bar]');
    this.elBosTeksHp = root.querySelector('[data-pg-bos-teks]');
    this.elPetunjuk = root.querySelector('[data-pg-petunjuk]');
    this.elKontrolSentuh = root.querySelector('[data-pg-kontrol-sentuh]');
    this.elOverlayLayar = root.querySelector('[data-pg-overlay]');
    this.elOverlaySoal = root.querySelector('[data-pg-overlay-soal]');
  }

  private pasangEventUi(): void {
    if (!this.akarDom || !this.engine) return;

    this.elBtnSuara?.addEventListener('click', () => this.engine?.toggleSuara());
    this.elBtnGelap?.addEventListener('click', () =>
      this.engine?.toggleModeGelap()
    );
    this.elBtnLayarPenuh?.addEventListener('click', () => {
      if (this.akarDom) this.engine?.toggleLayarPenuh(this.akarDom);
    });

    const btnJeda = this.akarDom.querySelector('[data-pg-btn-jeda]');
    btnJeda?.addEventListener('click', () => this.engine?.jedaAtauLanjut());

    const tombolSentuh =
      this.akarDom.querySelectorAll<HTMLButtonElement>('[data-pg-touch]');
    tombolSentuh.forEach((btn) => {
      const aksi = btn.dataset.pgTouch as
        | 'kiri'
        | 'kanan'
        | 'lompat'
        | 'bawah';

      const tekan = (e: PointerEvent) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        this.engine?.aturTombolSentuh(aksi, true);
      };
      const lepas = (e: PointerEvent) => {
        e.preventDefault();
        this.engine?.aturTombolSentuh(aksi, false);
      };

      btn.addEventListener('pointerdown', tekan);
      btn.addEventListener('pointerup', lepas);
      btn.addEventListener('pointercancel', lepas);
      btn.addEventListener('lostpointercapture', lepas);
    });

    this.handleTouchDetectBound = () => {
      if (!this.sentuhTerdeteksi) {
        this.sentuhTerdeteksi = true;
        this.perbaruiVisibilitasSentuh(this.lastStatus);
      }
    };
    window.addEventListener('touchstart', this.handleTouchDetectBound, {
      passive: true,
    });

    this.handleResizeCheckBound = () => {
      if (window.innerWidth <= 900 && !this.sentuhTerdeteksi) {
        this.sentuhTerdeteksi = true;
        this.perbaruiVisibilitasSentuh(this.lastStatus);
      }
    };
    window.addEventListener('resize', this.handleResizeCheckBound);
  }

  private perbaruiVisibilitasSentuh(status: string): void {
    if (!this.elKontrolSentuh) return;
    const tampil = this.sentuhTerdeteksi && status === 'BERMAIN';
    this.elKontrolSentuh.classList.toggle('hidden', !tampil);
    this.elKontrolSentuh.classList.toggle('flex', tampil);
  }

  private perbaruiUi(hud: HudSnapshot): void {
    if (this.elHudAtas) {
      const tampilHud = hud.status !== 'AWAL';
      this.elHudAtas.style.opacity = tampilHud ? '1' : '0';
      this.elHudAtas.style.pointerEvents = tampilHud ? '' : 'none';
    }

    if (this.elPilNyawa) {
      let htmlHati = '';
      for (let i = 0; i < hud.nyawaMaks; i++) {
        htmlHati += i < hud.nyawa ? IKON_HATI_PENUH : IKON_HATI_KOSONG;
      }
      this.elPilNyawa.innerHTML = htmlHati;

      if (
        hud.denyutNyawaKey !== this.lastDenyutKey &&
        hud.denyutNyawaKey > 0
      ) {
        this.lastDenyutKey = hud.denyutNyawaKey;
        this.elPilNyawa.classList.remove('pg-animate-heart');
        void this.elPilNyawa.offsetWidth;
        this.elPilNyawa.classList.add('pg-animate-heart');
      }
    }

    if (this.elTeksKoin) {
      this.elTeksKoin.textContent = `${hud.koin} / ${hud.totalKoin}`;
    }
    if (
      this.elPilKoin &&
      hud.goyangKoinKey !== this.lastGoyangKey &&
      hud.goyangKoinKey > 0
    ) {
      this.lastGoyangKey = hud.goyangKoinKey;
      this.elPilKoin.classList.remove('pg-animate-coin');
      void this.elPilKoin.offsetWidth;
      this.elPilKoin.classList.add('pg-animate-coin');
    }

    if (this.elTeksSkor) {
      this.elTeksSkor.textContent = `${hud.skor}`;
    }
    if (this.elTeksSoalZona) {
      this.elTeksSoalZona.textContent = `${hud.soalSelesaiZona}/${hud.totalSoalZona}`;
    }
    if (this.elTeksLevel) {
      this.elTeksLevel.textContent = hud.namaLevel;
    }
    if (this.elTeksWaktu) {
      this.elTeksWaktu.textContent = formatWaktu(hud.waktuDetik);
    }

    if (this.elBosHud && this.elBosBarIsi && this.elBosTeksHp) {
      const tampilBos = hud.bosTampil && hud.status === 'BERMAIN';
      this.elBosHud.classList.toggle('hidden', !tampilBos);
      this.elBosHud.classList.toggle('flex', tampilBos);
      if (tampilBos) {
        const persen = Math.max(
          0,
          Math.min(100, (hud.bosHp / Math.max(1, hud.bosMaxHp)) * 100)
        );
        this.elBosBarIsi.style.width = `${persen}%`;
        this.elBosTeksHp.textContent = `${hud.bosHp}/${hud.bosMaxHp}`;
      }
    }

    if (this.elPesanInfo) {
      if (hud.pesanInfo && hud.status === 'BERMAIN') {
        this.elPesanInfo.textContent = hud.pesanInfo;
        this.elPesanInfo.classList.remove('hidden');
        if (hud.pesanInfoKey !== this.lastPesanKey) {
          this.lastPesanKey = hud.pesanInfoKey;
          this.elPesanInfo.classList.remove('pg-animate-modal');
          void this.elPesanInfo.offsetWidth;
          this.elPesanInfo.classList.add('pg-animate-modal');
        }
      } else {
        this.elPesanInfo.classList.add('hidden');
      }
    }

    if (this.elBtnSuara) {
      this.elBtnSuara.innerHTML = hud.suaraAktif
        ? buatSvgIkon(
            '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
            'none',
            18
          )
        : buatSvgIkon(
            '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
            'none',
            18
          );
    }

    if (this.elBtnGelap) {
      this.elBtnGelap.innerHTML = hud.modeGelap
        ? buatSvgIkon(
            '<circle cx="12" cy="12" r="4" fill="#FFD447"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
            'none',
            18
          )
        : buatSvgIkon(
            '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="#A5B4FC"/>',
            'none',
            18
          );
    }

    if (this.elBtnLayarPenuh) {
      this.elBtnLayarPenuh.innerHTML = hud.layarPenuh
        ? buatSvgIkon(
            '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',
            'none',
            18
          )
        : buatSvgIkon(
            '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
            'none',
            18
          );
    }

    if (this.elPetunjuk) {
      const tampilBar =
        hud.status === 'BERMAIN' && hud.tampilPetunjuk && !this.sentuhTerdeteksi;
      this.elPetunjuk.style.opacity = tampilBar ? '1' : '0';
    }

    this.perbaruiVisibilitasSentuh(hud.status);

    if (hud.status !== this.lastStatus) {
      this.lastStatus = hud.status;
      this.renderOverlayStatus(hud);
    }
  }

  private renderOverlayStatus(hud: HudSnapshot): void {
    if (!this.elOverlayLayar) return;

    if (
      hud.status === 'BERMAIN' ||
      hud.status === 'SOAL' ||
      hud.status === 'TRANSISI'
    ) {
      this.elOverlayLayar.className = 'hidden';
      this.elOverlayLayar.innerHTML = '';
      return;
    }

    this.elOverlayLayar.className =
      hud.status === 'AWAL'
        ? 'absolute inset-0 z-30 flex items-center justify-center p-4 bg-gradient-to-b from-[#1F2A44]/20 via-transparent to-[#1F2A44]/40'
        : 'absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0F172A]/55 overflow-y-auto';

    if (hud.status === 'AWAL') {
      this.elOverlayLayar.innerHTML = `
        <div class="pg-animate-modal w-full max-w-lg rounded-[24px] bg-white/95 border-[4px] border-[#1F2A44] shadow-[0_12px_0_rgba(31,42,68,0.28)] p-6 sm:p-8 text-center text-[#1F2A44]">
          <div class="inline-flex items-center gap-2 rounded-full bg-[#E6F7FF] border-[2.5px] border-[#1F2A44] px-3.5 py-1 text-xs sm:text-sm font-extrabold text-[#1F2A44] mb-3">
            3 Zona · Hutan Ceria → Gua Kristal → Kastil Naga
          </div>

          <h1 class="text-3xl sm:text-4xl font-black tracking-tight text-[#1F2A44] leading-tight">
            Petualangan Edukasi 2D
          </h1>
          <p class="mt-2 text-sm sm:text-base font-bold text-[#475569]">
            Temukan &amp; aktifkan berbagai benda pengetahuan dari jalur atas hingga bawah, kalahkan Bos Naga di Kastil, dan raih garis FINISH!
          </p>

          <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button type="button" data-pg-aksi="mulai" class="cursor-pointer w-full sm:w-auto min-w-[210px] rounded-full bg-[#7BD34B] hover:bg-[#69C439] px-7 py-3.5 border-[3.5px] border-[#1F2A44] shadow-[0_5px_0_#1F2A44] active:translate-y-1 active:shadow-[0_1px_0_#1F2A44] text-lg font-black text-[#1F2A44] transition-all">
              Mulai Bermain
            </button>
          </div>

          <p class="mt-5 text-xs sm:text-sm font-bold text-[#64748B]">
            Panah / WASD Gerak · Spasi Lompat · Bawah + Spasi Turun Jembatan · Esc Jeda
          </p>
        </div>
      `;
    } else if (hud.status === 'JEDA') {
      this.elOverlayLayar.innerHTML = `
        <div class="pg-animate-modal w-full max-w-md rounded-[22px] bg-white border-[4px] border-[#1F2A44] shadow-[0_12px_0_rgba(31,42,68,0.3)] p-6 sm:p-7 text-center text-[#1F2A44]">
          <h2 class="text-2xl sm:text-3xl font-black">Permainan Dijeda</h2>
          <p class="mt-1.5 text-sm font-bold text-[#475569]">${hud.namaLevel}</p>

          <div class="mt-6 flex flex-col gap-3">
            <button type="button" data-pg-aksi="lanjut" class="cursor-pointer w-full rounded-full bg-[#7BD34B] hover:bg-[#69C439] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Lanjutkan
            </button>
            <button type="button" data-pg-aksi="ulang-awal" class="cursor-pointer w-full rounded-full bg-[#FFE066] hover:bg-[#F5D245] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Mulai dari Awal
            </button>
            <button type="button" data-pg-aksi="menu" class="cursor-pointer w-full rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Kembali ke Layar Awal
            </button>
          </div>
        </div>
      `;
    } else if (hud.status === 'KALAH') {
      const teksCheckpoint = hud.bisaUlangCheckpoint
        ? 'Ulangi dari Checkpoint Terakhir'
        : 'Ulangi dari Awal Zona Ini';
      this.elOverlayLayar.innerHTML = `
        <div class="pg-animate-modal w-full max-w-md rounded-[22px] bg-white border-[4px] border-[#1F2A44] shadow-[0_12px_0_rgba(31,42,68,0.3)] p-6 sm:p-7 text-center text-[#1F2A44]">
          <div class="mx-auto mb-3 w-14 h-14 rounded-2xl bg-[#FFE4E8] border-[3px] border-[#1F2A44] flex items-center justify-center">
            ${IKON_HATI_KOSONG}
          </div>
          <h2 class="text-2xl sm:text-3xl font-black text-[#D62839]">Nyawa Habis!</h2>
          <p class="mt-1.5 text-sm font-bold text-[#475569]">
            Jangan menyerah! Pilih tempat untuk melanjutkan petualanganmu.
          </p>

          <div class="mt-6 flex flex-col gap-3">
            <button type="button" data-pg-aksi="ulang-checkpoint" class="cursor-pointer w-full rounded-full bg-[#6EC6FF] hover:bg-[#52B6FA] px-6 py-3.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              ${teksCheckpoint} (3 Nyawa)
            </button>
            <button type="button" data-pg-aksi="ulang-awal" class="cursor-pointer w-full rounded-full bg-[#FFE066] hover:bg-[#F5D245] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Mulai dari Awal (Zona 1)
            </button>
          </div>
        </div>
      `;
    } else if (hud.status === 'MENANG') {
      const daftarSalahHtml =
        hud.riwayatSalah.length === 0
          ? `<div class="mt-4 rounded-2xl bg-[#F0FDF4] border-[2.5px] border-[#166534] p-3 text-sm font-extrabold text-[#15803D]">
              Sempurna! Semua soal di Hutan, Gua, dan Kastil Bos Naga terjawab tanpa kesalahan.
            </div>`
          : `<div class="mt-4 text-left">
              <div class="text-xs font-black text-[#475569] mb-2">
                Pembahasan Soal yang Salah (${hud.riwayatSalah.length}):
              </div>
              <div class="max-h-44 overflow-y-auto space-y-2 pr-1">
                ${hud.riwayatSalah
                  .map(
                    (item, idx) => `
                  <div class="rounded-xl bg-[#FEF2F2] border-[2px] border-[#1F2A44] p-2.5 text-xs">
                    <div class="font-black text-[#1F2A44]">${idx + 1}. [${escapeHtml(item.konteks)}] ${escapeHtml(item.soal.q)}</div>
                    <div class="mt-1 font-bold text-[#15803D]">
                      Jawaban benar (${HURUF_OPSI[item.soal.jawaban]}): ${escapeHtml(item.soal.opsi[item.soal.jawaban] ?? '')}
                    </div>
                    <div class="mt-0.5 font-semibold text-[#475569]">
                      ${escapeHtml(item.soal.pembahasan)}
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>`;

      this.elOverlayLayar.innerHTML = `
        <div class="pg-animate-modal w-full max-w-xl rounded-[22px] bg-white border-[4px] border-[#1F2A44] shadow-[0_12px_0_rgba(31,42,68,0.3)] p-5 sm:p-7 text-center text-[#1F2A44] my-auto">
          <div class="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] border-[2.5px] border-[#1F2A44] px-3.5 py-1 text-xs font-black text-[#166534] mb-2">
            Semua 3 Zona Selesai!
          </div>
          <h2 class="text-2xl sm:text-3xl font-black text-[#1F2A44]">Selamat! Bos Naga Takluk!</h2>

          <div class="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div class="rounded-2xl bg-[#DCFCE7] border-[2.5px] border-[#1F2A44] p-2">
              <div class="text-[11px] font-extrabold text-[#166534]">Benar</div>
              <div class="text-lg font-black tabular-nums">${hud.benar}</div>
            </div>
            <div class="rounded-2xl bg-[#FEE2E2] border-[2.5px] border-[#1F2A44] p-2">
              <div class="text-[11px] font-extrabold text-[#991B1B]">Salah</div>
              <div class="text-lg font-black tabular-nums">${hud.salah}</div>
            </div>
            <div class="rounded-2xl bg-[#FFF9DB] border-[2.5px] border-[#1F2A44] p-2">
              <div class="text-[11px] font-extrabold text-[#64748B]">Koin</div>
              <div class="text-lg font-black tabular-nums">${hud.koin}/${hud.totalKoin}</div>
            </div>
            <div class="rounded-2xl bg-[#E0F2FE] border-[2.5px] border-[#1F2A44] p-2">
              <div class="text-[11px] font-extrabold text-[#64748B]">Skor</div>
              <div class="text-lg font-black tabular-nums">${hud.skor}</div>
            </div>
            <div class="col-span-2 sm:col-span-1 rounded-2xl bg-[#F3E8FF] border-[2.5px] border-[#1F2A44] p-2">
              <div class="text-[11px] font-extrabold text-[#64748B]">Waktu</div>
              <div class="text-lg font-black pg-font-mono">${formatWaktu(hud.waktuDetik)}</div>
            </div>
          </div>

          ${daftarSalahHtml}

          <div class="mt-5 flex flex-col sm:flex-row gap-2.5">
            <button type="button" data-pg-aksi="ulang-awal" class="cursor-pointer flex-1 rounded-full bg-[#7BD34B] hover:bg-[#69C439] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Main Lagi
            </button>
            <button type="button" data-pg-aksi="menu" class="cursor-pointer flex-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] px-6 py-3 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-base font-black text-[#1F2A44]">
              Layar Awal
            </button>
          </div>
        </div>
      `;
    }

    const tombolModal =
      this.elOverlayLayar.querySelectorAll<HTMLButtonElement>('[data-pg-aksi]');
    tombolModal.forEach((btn) => {
      btn.addEventListener('click', () => {
        const aksi = btn.dataset.pgAksi;
        if (aksi === 'mulai' || aksi === 'ulang-awal') {
          this.engine?.mulaiBermainDariAwal();
        } else if (aksi === 'lanjut') {
          this.engine?.jedaAtauLanjut();
        } else if (aksi === 'ulang-checkpoint') {
          this.engine?.ulangiDariCheckpointTerakhir();
        } else if (aksi === 'menu') {
          this.engine?.kembaliKeMenuAwal();
        }
      });
    });
  }
}

export const PlatformerGame = new PengendaliPlatformerGame();
export { CONFIG };
