import { PengelolaAudio } from './audio';
import { CallbackHasilSoal, ItemSoal } from './types';

const HURUF_OPSI = ['A', 'B', 'C', 'D'];
const WARNA_LINGKARAN = [
  'bg-[#38BDF8] text-[#1F2A44]',
  'bg-[#FFD447] text-[#1F2A44]',
  'bg-[#F472B6] text-[#1F2A44]',
  'bg-[#A78BFA] text-[#1F2A44]',
];

function escapeHtml(teks: string): string {
  return teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pilihWarnaLencana(konteksLabel: string): string {
  const lower = konteksLabel.toLowerCase();
  if (lower.includes('bos naga')) {
    return 'bg-[#FEE2E2] text-[#991B1B]';
  }
  if (lower.includes('gerbang')) {
    return 'bg-[#E0F2FE] text-[#075985]';
  }
  if (lower.includes('pos') || lower.includes('checkpoint')) {
    return 'bg-[#FFE4E6] text-[#9F1239]';
  }
  if (lower.includes('kristal') || lower.includes('buku')) {
    return 'bg-[#F3E8FF] text-[#6B21A8]';
  }
  return 'bg-[#FEF3C7] text-[#92400E]';
}

/**
 * Fungsi pemanggil panel soal terpisah agar mudah diintegrasikan ulang.
 * Menampilkan modal soal pilihan ganda sesuai spesifikasi grafis kartun 2.5D.
 */
export function tampilkanSoal(
  wadahOverlay: HTMLElement,
  soal: ItemSoal,
  konteksLabel: string,
  onSelesai: CallbackHasilSoal,
  audio?: PengelolaAudio
): () => void {
  let sudahDijawab = false;
  let pilihanTerpilih = -1;

  const warnaKonteks = pilihWarnaLencana(konteksLabel);

  wadahOverlay.className =
    'absolute inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#0F172A]/60 backdrop-blur-sm overflow-y-auto';

  wadahOverlay.innerHTML = `
    <div class="pg-animate-modal w-full max-w-2xl rounded-[20px] bg-white border-[4px] border-[#1F2A44] shadow-[0_14px_0_rgba(31,42,68,0.34)] p-5 sm:p-7 text-[#1F2A44] my-auto">
      <div class="flex items-center justify-between gap-2 mb-3">
        <span class="inline-flex items-center rounded-full ${warnaKonteks} border-[2.5px] border-[#1F2A44] px-3 py-1 text-xs sm:text-sm font-black">
          ${escapeHtml(konteksLabel)}
        </span>
        <span class="text-xs font-extrabold text-[#64748B]">
          Pilih jawaban yang tepat (A–D)
        </span>
      </div>

      <h2 class="text-lg sm:text-xl font-black leading-snug text-[#1F2A44]">
        ${escapeHtml(soal.q)}
      </h2>

      <div class="mt-4 flex flex-col gap-2.5" data-pg-daftar-opsi>
        ${soal.opsi
          .slice(0, 4)
          .map(
            (teksOpsi, idx) => `
          <button
            type="button"
            data-pg-opsi="${idx}"
            class="cursor-pointer group w-full min-h-[56px] rounded-full bg-[#F8FAFC] hover:bg-[#EFF6FF] border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] px-3.5 py-2.5 flex items-center gap-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:scale-[1.01] active:translate-y-0.5 active:shadow-[0_1px_0_#1F2A44]"
          >
            <span data-pg-huruf class="shrink-0 w-9 h-9 rounded-full ${WARNA_LINGKARAN[idx]} border-[2.5px] border-[#1F2A44] flex items-center justify-center font-black text-base">
              ${HURUF_OPSI[idx]}
            </span>
            <span class="flex-1 text-sm sm:text-base font-extrabold leading-snug text-[#1F2A44]">
              ${escapeHtml(teksOpsi)}
            </span>
            <span data-pg-ikon-status class="shrink-0 hidden w-7 h-7 items-center justify-center rounded-full border-[2px] border-[#1F2A44] font-black text-sm"></span>
          </button>
        `
          )
          .join('')}
      </div>

      <!-- Panel Pembahasan (muncul setelah dijawab) -->
      <div data-pg-pembahasan class="hidden mt-4 rounded-2xl border-[3px] border-[#1F2A44] p-3.5 sm:p-4">
        <div class="flex items-start gap-2.5">
          <div data-pg-status-judul class="text-sm sm:text-base font-black mb-1"></div>
        </div>
        <p class="text-xs sm:text-sm font-bold text-[#334155] leading-relaxed">
          ${escapeHtml(soal.pembahasan)}
        </p>
        <div class="mt-3 flex justify-end">
          <button
            type="button"
            data-pg-lanjut-soal
            class="cursor-pointer min-w-[140px] rounded-full bg-[#7BD34B] hover:bg-[#69C439] px-6 py-2.5 border-[3px] border-[#1F2A44] shadow-[0_4px_0_#1F2A44] active:translate-y-0.5 text-sm sm:text-base font-black text-[#1F2A44]"
          >
            Lanjut
          </button>
        </div>
      </div>
    </div>
  `;

  const tombolOpsi = Array.from(
    wadahOverlay.querySelectorAll<HTMLButtonElement>('[data-pg-opsi]')
  );
  const elPembahasan = wadahOverlay.querySelector<HTMLDivElement>(
    '[data-pg-pembahasan]'
  )!;
  const elStatusJudul = wadahOverlay.querySelector<HTMLDivElement>(
    '[data-pg-status-judul]'
  )!;
  const btnLanjut = wadahOverlay.querySelector<HTMLButtonElement>(
    '[data-pg-lanjut-soal]'
  )!;

  const selesaikan = () => {
    bersihkanKey();
    audio?.suaraKlik();
    wadahOverlay.className = 'hidden';
    wadahOverlay.innerHTML = '';
    onSelesai(pilihanTerpilih === soal.jawaban, pilihanTerpilih);
  };

  const pilihJawaban = (idx: number) => {
    if (sudahDijawab) return;
    if (idx < 0 || idx >= tombolOpsi.length) return;
    sudahDijawab = true;
    pilihanTerpilih = idx;

    const benar = idx === soal.jawaban;
    if (benar) {
      audio?.suaraBenar();
    } else {
      audio?.suaraSalah();
    }

    tombolOpsi.forEach((btn, i) => {
      btn.disabled = true;
      btn.classList.remove(
        'hover:-translate-y-0.5',
        'hover:scale-[1.01]',
        'hover:bg-[#EFF6FF]',
        'cursor-pointer'
      );
      btn.classList.add('cursor-default');

      const ikonStatus = btn.querySelector<HTMLSpanElement>(
        '[data-pg-ikon-status]'
      )!;

      if (i === soal.jawaban) {
        btn.classList.remove('bg-[#F8FAFC]');
        btn.classList.add('bg-[#DCFCE7]', 'border-[#166534]');
        ikonStatus.classList.remove('hidden');
        ikonStatus.classList.add(
          'flex',
          'bg-[#22C55E]',
          'text-white'
        );
        ikonStatus.textContent = '✓';
      } else if (i === idx && !benar) {
        btn.classList.remove('bg-[#F8FAFC]');
        btn.classList.add(
          'bg-[#FEE2E2]',
          'border-[#991B1B]',
          'pg-animate-shake'
        );
        ikonStatus.classList.remove('hidden');
        ikonStatus.classList.add(
          'flex',
          'bg-[#EF4444]',
          'text-white'
        );
        ikonStatus.textContent = '✕';
      } else {
        btn.classList.add('opacity-65');
      }
    });

    elPembahasan.classList.remove('hidden');
    if (benar) {
      elPembahasan.classList.add('bg-[#F0FDF4]');
      elStatusJudul.className =
        'text-sm sm:text-base font-black mb-1 text-[#15803D]';
      elStatusJudul.textContent = 'Jawaban Benar!';
    } else {
      elPembahasan.classList.add('bg-[#FEF2F2]');
      elStatusJudul.className =
        'text-sm sm:text-base font-black mb-1 text-[#B91C1C]';
      elStatusJudul.textContent = 'Jawaban Kurang Tepat (Nyawa -1)';
    }

    setTimeout(() => btnLanjut.focus(), 40);
  };

  tombolOpsi.forEach((btn, idx) => {
    btn.addEventListener('click', () => pilihJawaban(idx));
  });
  btnLanjut.addEventListener('click', selesaikan);

  // Dukungan keyboard A/B/C/D atau 1/2/3/4 dan Enter/Spasi untuk lanjut
  const padaKey = (e: KeyboardEvent) => {
    if (!sudahDijawab) {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === '1') pilihJawaban(0);
      else if (k === 'b' || k === '2') pilihJawaban(1);
      else if (k === 'c' || k === '3') pilihJawaban(2);
      else if (k === 'd' || k === '4') pilihJawaban(3);
    } else if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      selesaikan();
    }
  };
  window.addEventListener('keydown', padaKey);

  const bersihkanKey = () => {
    window.removeEventListener('keydown', padaKey);
  };

  return () => {
    bersihkanKey();
    wadahOverlay.className = 'hidden';
    wadahOverlay.innerHTML = '';
  };
}
