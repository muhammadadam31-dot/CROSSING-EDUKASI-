/**
 * Mesin efek suara prosedural menggunakan Web Audio API.
 * Tidak memerlukan file audio eksternal dan aman terhadap kebijakan autoplay browser.
 */
export class PengelolaAudio {
  private ctx: AudioContext | null = null;
  private aktif = true;

  public aturAktif(nilai: boolean): void {
    this.aktif = nilai;
  }

  public apakahAktif(): boolean {
    return this.aktif;
  }

  public bukaKunci(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private mainkanNada(
    frekAwal: number,
    frekAkhir: number,
    durasi: number,
    tipe: OscillatorType = 'sine',
    volume = 0.14,
    tunda = 0
  ): void {
    if (!this.aktif) return;
    this.bukaKunci();
    if (!this.ctx) return;

    const sekarang = this.ctx.currentTime + tunda;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = tipe;
    osc.frequency.setValueAtTime(frekAwal, sekarang);
    if (frekAkhir !== frekAwal) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, frekAkhir),
        sekarang + durasi
      );
    }

    gain.gain.setValueAtTime(0.001, sekarang);
    gain.gain.linearRampToValueAtTime(volume, sekarang + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, sekarang + durasi);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(sekarang);
    osc.stop(sekarang + durasi + 0.02);
  }

  public suaraLompat(): void {
    this.mainkanNada(290, 580, 0.13, 'triangle', 0.14);
  }

  public suaraKoin(): void {
    this.mainkanNada(880, 920, 0.07, 'sine', 0.12, 0);
    this.mainkanNada(1318, 1360, 0.14, 'sine', 0.12, 0.06);
  }

  public suaraInjakMusuh(): void {
    this.mainkanNada(240, 120, 0.09, 'square', 0.09, 0);
    this.mainkanNada(390, 620, 0.12, 'triangle', 0.13, 0.04);
  }

  public suaraKenaDamage(): void {
    this.mainkanNada(260, 95, 0.22, 'sawtooth', 0.11, 0);
    this.mainkanNada(160, 75, 0.22, 'triangle', 0.12, 0.05);
  }

  public suaraCheckpoint(): void {
    this.mainkanNada(523.25, 523.25, 0.09, 'triangle', 0.12, 0);
    this.mainkanNada(659.25, 659.25, 0.09, 'triangle', 0.12, 0.08);
    this.mainkanNada(783.99, 783.99, 0.18, 'triangle', 0.14, 0.16);
  }

  public suaraBenar(): void {
    this.mainkanNada(587.33, 587.33, 0.08, 'triangle', 0.13, 0);
    this.mainkanNada(880, 920, 0.18, 'triangle', 0.14, 0.08);
  }

  public suaraSalah(): void {
    this.mainkanNada(240, 180, 0.14, 'sawtooth', 0.09, 0);
    this.mainkanNada(175, 115, 0.22, 'sawtooth', 0.09, 0.11);
  }

  public suaraGerbangTerbuka(): void {
    this.mainkanNada(220, 440, 0.2, 'triangle', 0.13, 0);
    this.mainkanNada(440, 660, 0.2, 'triangle', 0.13, 0.12);
  }

  public suaraTerkunci(): void {
    this.mainkanNada(210, 160, 0.1, 'square', 0.07, 0);
  }

  public suaraTransisiZona(): void {
    this.mainkanNada(330, 440, 0.16, 'triangle', 0.12, 0);
    this.mainkanNada(440, 587, 0.16, 'triangle', 0.12, 0.12);
    this.mainkanNada(587, 784, 0.26, 'triangle', 0.13, 0.24);
  }

  public suaraMenang(): void {
    const nada = [523.25, 659.25, 783.99, 1046.5];
    nada.forEach((f, idx) => {
      this.mainkanNada(f, f * 1.02, 0.18, 'triangle', 0.14, idx * 0.09);
    });
  }

  public suaraGameOver(): void {
    const nada = [392, 349.23, 311.13, 261.63];
    nada.forEach((f, idx) => {
      this.mainkanNada(f, f * 0.96, 0.2, 'sawtooth', 0.08, idx * 0.13);
    });
  }

  public suaraKlik(): void {
    this.mainkanNada(620, 760, 0.05, 'sine', 0.08);
  }
}
