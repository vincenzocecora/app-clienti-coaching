'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { arricchisciAlimento, extraDaOpenFoodFacts } from '../lib/nutrienti';

const numero = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
};

export function IconaCodiceABarre({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} aria-label={label || 'Codice a barre'} title="Codice a barre" style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 34, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>
      <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><g fill="#4d0000"><rect x="0" width="2" height="20"/><rect x="4" width="1" height="20"/><rect x="7" width="3" height="20"/><rect x="12" width="1" height="20"/><rect x="15" width="2" height="20"/><rect x="19" width="4" height="20"/><rect x="24" width="2" height="20"/></g></svg>
    </button>
  );
}

export default function CodiceABarre({ onUsa, aperto, setAperto }) {
  const [codice, setCodice] = useState('');
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState('');
  const [scelto, setScelto] = useState(null);
  const [scanner, setScanner] = useState(false);
  const scannerRef = useRef(null);
  const apertoRef = useRef(aperto);
  const letturaRef = useRef(false);
  const idScanner = useId().replace(/:/g, '');
  const pannelloRef = useRef(null);

  const fermaScanner = async () => {
    const scannerAttivo = scannerRef.current;
    scannerRef.current = null;
    setScanner(false);
    document.querySelectorAll('video').forEach((video) => {
      try { video.srcObject?.getTracks?.().forEach((traccia) => traccia.stop()); video.srcObject = null; } catch (e) {}
    });
    if (scannerAttivo) {
      try { await scannerAttivo.stop(); } catch (e) { /* già fermo */ }
      try { scannerAttivo.clear(); } catch (e) { /* già pulito */ }
    }
  };
  useEffect(() => {
    const fermaSeNascosta = () => { if (document.hidden) fermaScanner(); };
    document.addEventListener('visibilitychange', fermaSeNascosta);
    window.addEventListener('pagehide', fermaScanner);
    return () => { document.removeEventListener('visibilitychange', fermaSeNascosta); window.removeEventListener('pagehide', fermaScanner); fermaScanner(); };
  }, []);
  useEffect(() => {
    apertoRef.current = aperto;
    if (!aperto) {
      fermaScanner();
      setScelto(null); setErrore(''); setCodice(''); setCaricamento(false);
      letturaRef.current = false;
    } else {
      if (!scannerRef.current && !scelto) avviaScanner();
      setTimeout(() => {
        const pannello = pannelloRef.current;
        if (!pannello) return;
        const rettangolo = pannello.getBoundingClientRect();
        const margine = 16;
        if (rettangolo.bottom > window.innerHeight - margine) {
          window.scrollBy({ top: rettangolo.bottom - window.innerHeight + margine, behavior: 'smooth' });
        }
      }, 350);
    }
  }, [aperto]);

  const cercaCodice = async (valore) => {
    if (letturaRef.current) return;
    letturaRef.current = true;
    const pulito = String(valore || '').replace(/\D/g, '');
    if (pulito.length < 8) { letturaRef.current = false; setErrore('Codice non letto: riprova a inquadrare.'); return; }
    fermaScanner();
    setCaricamento(true); setErrore(''); setScelto(null);
    try {
      const risposta = await fetch(`https://world.openfoodfacts.org/api/v2/product/${pulito}.json?fields=product_name,product_name_it,brands,nutriments`);
      if (!risposta.ok) throw new Error('non trovato');
      const dati = await risposta.json();
      const prodotto = dati.product || {};
      const nomeBase = (prodotto.product_name_it || prodotto.product_name || '').trim();
      const marca = (prodotto.brands || '').split(',')[0].trim();
      const n = prodotto.nutriments || {};
      const c = numero(n.carbohydrates_100g); const p = numero(n.proteins_100g); const g = numero(n.fat_100g);
      if (!apertoRef.current) return;
      if (!nomeBase || c === null || p === null || g === null) {
        setErrore('Prodotto non trovato o valori mancanti: riclicca l’icona per riprovare, oppure usa Cerca sul web o Crea alimento.');
        return;
      }
      const nome = marca && !nomeBase.toLowerCase().includes(marca.toLowerCase()) ? `${nomeBase} (${marca})` : nomeBase;
      setScelto({ nome, marca, c: String(c).replace('.', ','), p: String(p).replace('.', ','), g: String(g).replace('.', ','), ...extraDaOpenFoodFacts(n) });
    } catch (e) {
      if (apertoRef.current) setErrore('Prodotto non trovato: riclicca l’icona per riprovare, oppure usa Cerca sul web o Crea alimento.');
    } finally { setCaricamento(false); }
  };

  const avviaScanner = async () => {
    if (scannerRef.current) return;
    letturaRef.current = false;
    setErrore('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrore('Fotocamera non disponibile su questo dispositivo.');
      return;
    }
    try {
      setScanner(true);
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
      await new Promise((risolvi) => setTimeout(risolvi, 100));
      if (!apertoRef.current) { setScanner(false); return; }
      const lettore = new Html5Qrcode(idScanner, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
        ],
        verbose: false,
      });
      scannerRef.current = lettore;
      await lettore.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 110 } },
        (testo) => { setCodice(testo); cercaCodice(testo); },
        () => {},
      );
      if (!apertoRef.current) await fermaScanner();
    } catch (e) {
      scannerRef.current = null;
      setScanner(false);
      setErrore('Fotocamera non autorizzata: consenti accesso fotocamera, poi riclicca l’icona per riprovare.');
    }
  };

  const usa = (salva) => {
    if (!scelto) return;
    const c = numero(scelto.c) || 0; const p = numero(scelto.p) || 0; const g = numero(scelto.g) || 0;
    onUsa(arricchisciAlimento({ ...scelto, nome: scelto.nome.trim(), kcal: Math.round(c * 4 + p * 4 + g * 9), c, p, g }), salva);
    setAperto(false); setScelto(null); setCodice('');
  };

  if (!aperto) return null;
  return (
    <div ref={pannelloRef} style={{ marginTop: 5 }}>
      {aperto && (
        <div style={{ border: '1px solid #b4b4b4', borderRadius: 8, padding: 8, marginTop: 5, background: '#e6e6e6', color: '#000' }}>
          {scanner && (
            <div style={{ maxWidth: 340, margin: '6px auto 0' }}>
              <style>{`#${idScanner} video { height: 180px !important; object-fit: cover; } #${idScanner} img { display: none !important; }`}</style>
              <div id={idScanner} style={{ width: '100%', height: 180, borderRadius: 8, background: '#000', overflow: 'hidden' }} />
            </div>
          )}
          {caricamento && <div style={{ fontSize: 12.5, color: '#333', marginTop: 6 }}>Ricerca prodotto…</div>}
          {errore && <div style={{ fontSize: 12.5, color: '#333', marginTop: 6 }}>{errore}</div>}
          {scelto && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 13, marginBottom: 6 }}><strong>{scelto.nome}</strong></div>
              <div style={{ fontSize: 11, color: '#333', marginBottom: 6 }}>Controlla i valori per 100g, poi scegli. Sodio, potassio, fibre, saturi e zuccheri dal prodotto, se disponibili, vanno nel Report generale; i mancanti saranno stimati e segnalati.</div>
              <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
                {['c', 'p', 'g'].map((k) => (
                  <label key={k} style={{ flex: 1, fontSize: 11, color: '#333' }}>{k.toUpperCase()}
                    <input value={scelto[k]} onChange={(e) => setScelto({ ...scelto, [k]: e.target.value })} inputMode="decimal" style={{ display: 'block', width: '100%', boxSizing: 'border-box', fontSize: 16, padding: '3px 6px', background: '#fff', color: '#000', border: '1px solid #ccc', borderRadius: 5 }} />
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => usa(true)} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Salva nella scheda</button>
                <button type="button" onClick={() => usa(false)} style={{ flex: 1, background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 7, padding: '7px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Usa senza salvare</button>
              </div>
              <div style={{ fontSize: 10.5, color: '#333', marginTop: 6 }}>Salvato solo nella scheda di questo cliente.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
