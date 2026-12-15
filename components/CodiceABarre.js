'use client';

import { useEffect, useId, useRef, useState } from 'react';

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
  const idScanner = useId().replace(/:/g, '');

  const fermaScanner = async () => {
    const scannerAttivo = scannerRef.current;
    scannerRef.current = null;
    setScanner(false);
    if (scannerAttivo) {
      try { await scannerAttivo.stop(); } catch (e) { /* già fermo */ }
      try { scannerAttivo.clear(); } catch (e) { /* già pulito */ }
    }
  };
  useEffect(() => () => { fermaScanner(); }, []);

  const cercaCodice = async (valore) => {
    const pulito = String(valore || '').replace(/\D/g, '');
    if (pulito.length < 8) { setErrore('Inserisci un codice a barre valido.'); return; }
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
      if (!nomeBase || c === null || p === null || g === null) {
        setErrore('Prodotto non trovato o valori mancanti: usa Cerca sul web o Crea alimento.');
        return;
      }
      const nome = marca && !nomeBase.toLowerCase().includes(marca.toLowerCase()) ? `${nomeBase} (${marca})` : nomeBase;
      setScelto({ nome, marca, c: String(c).replace('.', ','), p: String(p).replace('.', ','), g: String(g).replace('.', ',') });
    } catch (e) {
      setErrore('Prodotto non trovato: usa Cerca sul web o Crea alimento.');
    } finally { setCaricamento(false); }
  };

  const avviaScanner = async () => {
    setErrore('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrore('Fotocamera non disponibile: inserisci il codice a mano.');
      return;
    }
    try {
      setScanner(true);
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
      await new Promise((risolvi) => setTimeout(risolvi, 100));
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
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (testo) => { setCodice(testo); cercaCodice(testo); },
        () => {},
      );
    } catch (e) {
      scannerRef.current = null;
      setScanner(false);
      setErrore('Fotocamera non autorizzata: inserisci il codice a mano.');
    }
  };

  const usa = (salva) => {
    if (!scelto) return;
    const c = numero(scelto.c) || 0; const p = numero(scelto.p) || 0; const g = numero(scelto.g) || 0;
    onUsa({ nome: scelto.nome.trim(), kcal: Math.round(c * 4 + p * 4 + g * 9), c, p, g }, salva);
    setAperto(false); setScelto(null); setCodice('');
  };

  if (!aperto) return null;
  return (
    <div style={{ marginTop: 5 }}>
      {aperto && (
        <div style={{ border: '1px solid #ccc', borderRadius: 8, padding: 8, marginTop: 5, background: '#fff' }}>
          <button type="button" onClick={scanner ? fermaScanner : avviaScanner} style={{ width: '100%', background: '#4d0000', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
            {scanner ? 'Ferma fotocamera' : 'Scannerizza con fotocamera'}
          </button>
          {scanner && <div id={idScanner} style={{ width: '100%', borderRadius: 8, marginTop: 6, background: '#000', overflow: 'hidden' }} />}
          <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
            <input value={codice} onChange={(e) => setCodice(e.target.value)} placeholder="Codice a barre" inputMode="numeric" style={{ flex: 1, minWidth: 0, fontSize: 16, padding: '3px 8px', background: '#fff', color: '#000', border: '1px solid #ccc', borderRadius: 6 }} />
            <button type="button" onClick={() => cercaCodice(codice)} style={{ background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 6, padding: '3px 12px', fontWeight: 700, cursor: 'pointer' }}>Cerca</button>
          </div>
          {caricamento && <div style={{ fontSize: 12.5, color: '#666', marginTop: 6 }}>Ricerca prodotto…</div>}
          {errore && <div style={{ fontSize: 12.5, color: '#666', marginTop: 6 }}>{errore}</div>}
          {scelto && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 13, marginBottom: 6 }}><strong>{scelto.nome}</strong></div>
              <div style={{ fontSize: 11, color: '#666', marginBottom: 6 }}>Controlla i valori per 100g, poi scegli:</div>
              <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
                {['c', 'p', 'g'].map((k) => (
                  <label key={k} style={{ flex: 1, fontSize: 11, color: '#666' }}>{k.toUpperCase()}
                    <input value={scelto[k]} onChange={(e) => setScelto({ ...scelto, [k]: e.target.value })} inputMode="decimal" style={{ display: 'block', width: '100%', boxSizing: 'border-box', fontSize: 16, padding: '3px 6px', background: '#fff', color: '#000', border: '1px solid #ccc', borderRadius: 5 }} />
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => usa(true)} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Salva nella scheda</button>
                <button type="button" onClick={() => usa(false)} style={{ flex: 1, background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 7, padding: '7px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Usa senza salvare</button>
              </div>
              <div style={{ fontSize: 10.5, color: '#666', marginTop: 6 }}>Salvato solo nella scheda di questo cliente.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
