'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Contatti from './Contatti';

// Footer contatti del layout, una sola volta visibile: login,
// registrati, privacy, INFO (Chi sono/Panoramica inclusi) e HOME
// cliente hanno già i contatti
// propri nella pagina, quindi lì il footer non sta proprio nel DOM
// (niente link duplicati nascosti sotto le schermate a tutto
// schermo). Stessa cosa sulla schermata programmazione scaduta,
// che ha i contatti propri: marcata data-schermata-scaduta="1",
// il footer si toglie appena compare e torna quando sparisce
// (MENÙ scheda e resto dell'app lo tengono identico a prima).
export default function FooterContatti() {
  const pathname = usePathname() || '';
  const paginaConContattiPropri = pathname === '/login'
    || pathname === '/registrati' || pathname === '/privacy'
    || pathname === '/info' || pathname.startsWith('/info/')
    || pathname === '/cliente';
  const [schermataScaduta, setSchermataScaduta] = useState(false);

  useEffect(() => {
    if (!pathname.startsWith('/cliente/scheda/')) {
      setSchermataScaduta(false);
      return undefined;
    }
    const controlla = () => setSchermataScaduta(
      Boolean(document.querySelector('[data-schermata-scaduta="1"]')),
    );
    controlla();
    const osservatore = new MutationObserver((mutazioni) => {
      const rilevante = mutazioni.some((m) => [...m.addedNodes, ...m.removedNodes].some(
        (nodo) => nodo.nodeType === 1
          && (nodo.matches?.('[data-schermata-scaduta="1"]')
            || nodo.querySelector?.('[data-schermata-scaduta="1"]')),
      ));
      if (rilevante) controlla();
    });
    osservatore.observe(document.body, { childList: true, subtree: true });
    return () => osservatore.disconnect();
  }, [pathname]);

  if (paginaConContattiPropri || schermataScaduta) return null;
  return (
    <footer className="container footer-contatti no-stampa">
      <Contatti centro />
    </footer>
  );
}
