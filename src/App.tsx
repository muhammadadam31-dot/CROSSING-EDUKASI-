import { useEffect, useRef } from 'react';
import { CONFIG, PlatformerGame } from './game';

/**
 * Komponen utama aplikasi yang memasang modul PlatformerGame ke dalam wadah layar penuh.
 */
export default function App() {
  const wadahRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wadah = wadahRef.current;
    if (!wadah) return;

    PlatformerGame.mulai(CONFIG, wadah);
    return () => {
      PlatformerGame.berhenti();
    };
  }, []);

  return (
    <main className="w-screen h-screen overflow-hidden bg-[#1F2A44]">
      <div ref={wadahRef} className="w-full h-full" />
    </main>
  );
}
