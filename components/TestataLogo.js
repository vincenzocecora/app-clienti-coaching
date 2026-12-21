'use client';

import { usePathname } from 'next/navigation';
import { mostraBarraLogo } from '../lib/testata-logo';

export default function TestataLogo() {
  const percorso = usePathname();
  if (!mostraBarraLogo(percorso)) return null;
  return (
    <header className="header no-stampa">
      <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
    </header>
  );
}
