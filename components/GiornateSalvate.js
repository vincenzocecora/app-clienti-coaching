'use client';

import { useMemo, useState } from 'react';
import Tendina from './Tendina';
import ConfermaCentrale from './ConfermaCentrale';
import TestoScorrevole from './TestoScorrevole';
import {
  formattaGrammiEsatti,
  formattaInteroPreciso,
  nomePastoMostrato,
  normalizzaGiornataSalvata,
} from '../lib/giornate-salvate';
import { giorniNelMese } from '../lib/date-orari';
import { useSwipeMese } from '../lib/swipe-mese-calendario';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { GRADIENTE_BORDEAUX as GRADIENTE } from '../lib/gradiente-bordeaux';

// Componente unico GIORNATE SALVATE per Generatore e Calcolatrice:
// stesse caratteristiche in entrambe le sezioni (tendina chiusa a
// ogni ingresso, recenti in alto, titolo scorrevole oltre 25
// caratteri, OGGI/DATA, matita rinomina il solo titolo (la riga
// macro collegata resta intatta) al posto di ON/OFF e puntino,
// MOD grigio a sinistra della X a fondo destra, righino
// tra le giornate, pasti Titlecase con vuoti nascosti, macro sotto
// il titolo a 4px). Anche i pop-up (diario, rinomina, elimina,
// apri in modifica) vivono qui una volta sola, con testi uniformi.
//
// Pop-up centrali: ConfermaCentrale unico (titolo nero grassetto,
// sottotitolo grigio, Annulla bianco e Conferma/Elimina bordeaux
// dalle classi popup-centrale*).


function isoOggi() {
  return new Date().toLocaleDateString('en-CA');
}

// Flusso unico "Salva diario su oggi/data": calendario (se DATA) e
// conferma di sovrascrittura. Usato dalle giornate salvate e dalla
// giornata corrente di Generatore e Calcolatrice.
export function PopupSalvaDiario({ giornata, modoIniziale, onChiudi, onSalvaDiario }) {
  const [mese, setMese] = useState(() => (modoIniziale === 'DATA' ? new Date() : null));
  const [conferma, setConferma] = useState(() => (modoIniziale === 'OGGI' ? isoOggi() : null));
  const [slideMese, setSlideMese] = useState(0);
  const cambiaMese = (delta) => {
    setSlideMese(delta);
    setMese((v) => (v ? new Date(v.getFullYear(), v.getMonth() + delta, 1) : v));
  };
  const swipeMese = useSwipeMese(cambiaMese);
  useBloccoScrollPopupCentrale(Boolean(mese));

  if (conferma) {
    return (
      <ConfermaCentrale
        titolo={`Salvare nel diario del ${conferma.split('-').reverse().join('-')}?`}
        sottotitolo="Altri dati segnati nel diario di questa data saranno sovrascritti."
        onAnnulla={onChiudi}
        onConferma={() => { const data = conferma; onChiudi(); onSalvaDiario(giornata, data); }}
      />
    );
  }
  if (!mese) return null;
  return (
    <div role="dialog" aria-modal="true" data-popup-centrale="1" aria-label="Scegli la data del diario" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
      <div style={{ position: 'relative', background: 'radial-gradient(ellipse at center, #fff 0%, #fff 35%, #b8b8b8 78%, #8f8f8f 100%)', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center', boxSizing: 'border-box' }}>
       <button type="button" className="btn calendario-mese" aria-label="Mese precedente" onClick={() => cambiaMese(-1)} style={{ position: 'absolute', left: -16, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>‹</button>
       <button type="button" className="btn calendario-mese" aria-label="Mese successivo" onClick={() => cambiaMese(1)} style={{ position: 'absolute', right: -16, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>›</button>
       <div {...swipeMese.gestori} style={{ ...swipeMese.stileSlide, touchAction: 'pan-y', overflow: 'hidden' }}>
        <div key={`${mese.getFullYear()}-${mese.getMonth()}`} className={slideMese > 0 ? 'slide-mese-avanti' : slideMese < 0 ? 'slide-mese-indietro' : undefined}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <span className="popup-centrale-titolo" style={{ fontSize: 16 }}>{mese.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginTop: 14 }}>
          {['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'].map((giorno) => <div key={giorno} style={{ fontSize: 11, fontWeight: 800, color: '#4d0000' }}>{giorno}</div>)}
          {Array.from({ length: (new Date(mese.getFullYear(), mese.getMonth(), 1).getDay() + 6) % 7 }).map((_, i) => <div key={`vuoto-${i}`} />)}
          {/* Giorni reali: 29 febbraio solo anni bisestili. */}
          {Array.from({ length: giorniNelMese(mese.getFullYear(), mese.getMonth() + 1) }, (_, i) => i + 1).map((giorno) => {
            const data = new Date(mese.getFullYear(), mese.getMonth(), giorno).toLocaleDateString('en-CA');
            const oggi = data === isoOggi();
            return (
              <button key={giorno} type="button" className={`btn calendario-giorno${oggi ? ' calendario-oggi' : ''}`} style={{ padding: '8px 0' }} onClick={() => { if (swipeMese.clickBloccato()) return; setMese(null); setConferma(data); }}>{giorno}</button>
            );
          })}
        </div>
        </div>
       </div>
        <button type="button" className="popup-centrale-annulla calendario-annulla" onClick={onChiudi}>Annulla</button>
      </div>
    </div>
  );
}

function IconaDiario({ etichetta, onClick }) {
  return (
    <button type="button" data-bounce="1" aria-label={`Salva diario ${etichetta.toLowerCase()}`} onClick={onClick} style={{ background: 'none', border: 'none', padding: 0, marginLeft: 6, cursor: 'pointer', verticalAlign: 'middle', flexShrink: 0 }}>
      <svg width="34" height="34" viewBox="0 0 34 34"><rect x="2" y="4" width="30" height="27" rx="4" fill="#4d0000" /><rect x="5" y="11" width="24" height="17" fill="#fff" /><text x="17" y="23" textAnchor="middle" fontSize="8" fontWeight="800" fill="#000">{etichetta}</text></svg>
    </button>
  );
}

export default function GiornateSalvate({ giornate, risolviAlimento, onModifica, onElimina, onRinomina, onSalvaDiario, style }) {
  // Tendina sempre chiusa a ogni ingresso nella sezione: lo stato
  // nasce chiuso a ogni montaggio e non viene persistito.
  const [aperte, setAperte] = useState(false);
  const [diario, setDiario] = useState(null); // {giornata, modo}
  const [daEliminare, setDaEliminare] = useState(null); // indice originale
  const [daRinominare, setDaRinominare] = useState(null); // indice originale
  const [nuovoNome, setNuovoNome] = useState('');
  const [daModificare, setDaModificare] = useState(null); // giornata normalizzata

  const elenco = useMemo(
    () => (giornate || [])
      .map((giornata, indiceOriginale) => ({ giornata: normalizzaGiornataSalvata(giornata, risolviAlimento), indiceOriginale }))
      .reverse(),
    [giornate, risolviAlimento],
  );

  if (!elenco.length) return null;

  const titolo = { margin: 0, background: GRADIENTE, color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)', ...style };

  return (
    <div style={riquadro}>
      <button type="button" onClick={() => setAperte(!aperte)} style={{ ...titolo, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}>
        {aperte ? '▾' : '▸'} GIORNATE SALVATE ({elenco.length})
      </button>
      <Tendina aperto={aperte}>
        <div style={{ padding: 8 }}>
          {elenco.map(({ giornata, indiceOriginale }, posizione) => {
            const nome = giornata.titolo || giornata.riga || 'Giornata';
            return (
              <div key={indiceOriginale} style={{ marginBottom: 8, fontSize: 12.5, ...(posizione > 0 ? { borderTop: '1px solid #b4b4b4', paddingTop: 8 } : {}) }}>
                <div style={{ display: 'flex', alignItems: 'center', lineHeight: 1 }}>
                  <TestoScorrevole attivo={nome.length > 25} style={{ flex: '0 1 auto', color: '#4d0000', fontWeight: 700 }}>{nome}</TestoScorrevole>
                  {onSalvaDiario && ['OGGI', 'DATA'].map((etichetta) => (
                    <IconaDiario key={etichetta} etichetta={etichetta} onClick={() => setDiario({ giornata, modo: etichetta })} />
                  ))}
                  {onRinomina && (
                    <button type="button" onClick={() => { setDaRinominare(indiceOriginale); setNuovoNome(giornata.titolo || giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ background: 'none', border: 'none', color: '#4d0000', fontSize: 16, cursor: 'pointer', marginLeft: 6, padding: 0, flexShrink: 0 }}>✎</button>
                  )}
                  {onModifica && (
                    <button type="button" onClick={() => setDaModificare(giornata)} aria-label="Apri giornata in modifica" style={{ background: 'none', border: 'none', color: '#888', fontSize: 12, fontWeight: 700, cursor: 'pointer', marginLeft: 'auto', padding: 0, flexShrink: 0 }}>MOD</button>
                  )}
                  {onElimina && (
                    <button type="button" onClick={() => setDaEliminare(indiceOriginale)} aria-label="Elimina giornata" style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', marginLeft: 8, padding: 0, flexShrink: 0 }}>×</button>
                  )}
                </div>
                <div style={{ lineHeight: 1.15, marginTop: 4, marginBottom: 4 }}>
                  <strong>K</strong>{formattaInteroPreciso(giornata.totali.kcal)}{'  '}
                  <strong>C</strong>{formattaInteroPreciso(giornata.totali.c)}{'  '}
                  <strong>P</strong>{formattaInteroPreciso(giornata.totali.p)}{'  '}
                  <strong>G</strong>{formattaInteroPreciso(giornata.totali.g)}
                </div>
                {giornata.pasti.filter((pasto) => pasto.alimenti.length > 0).map((pasto, indicePasto) => (
                  <div key={`${pasto.pasto}-${indicePasto}`}>
                    <strong>{nomePastoMostrato(pasto.pasto)}:</strong>{' '}
                    {pasto.alimenti.map((alimento) => `${alimento.nome} ${formattaGrammiEsatti(alimento.grammi)}g`).join(' · ')}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </Tendina>

      {diario && (
        <PopupSalvaDiario
          giornata={diario.giornata}
          modoIniziale={diario.modo}
          onChiudi={() => setDiario(null)}
          onSalvaDiario={onSalvaDiario}
        />
      )}
      {daModificare && (
        <ConfermaCentrale
          titolo="Aprire in modifica?"
          sottotitolo="La modifica sovrascriverà i dati presenti."
          onAnnulla={() => setDaModificare(null)}
          onConferma={() => { const giornata = daModificare; setDaModificare(null); setAperte(false); onModifica(giornata); }}
        />
      )}
      {daRinominare !== null && (
        <ConfermaCentrale
          titolo="Rinomina giornata"
          onAnnulla={() => setDaRinominare(null)}
          onConferma={() => { const indice = daRinominare; setDaRinominare(null); onRinomina(indice, nuovoNome.trim()); }}
        >
          <input value={nuovoNome} onChange={(e) => setNuovoNome(e.target.value)} aria-label="Nuovo nome giornata" style={{ width: '100%', marginTop: 14, padding: '10px 12px', border: '1px solid #b4b4b4', borderRadius: 9, boxSizing: 'border-box' }} />
        </ConfermaCentrale>
      )}
      {daEliminare !== null && (
        <ConfermaCentrale
          titolo="Eliminare la giornata?"
          testoConferma="Elimina"
          onAnnulla={() => setDaEliminare(null)}
          onConferma={() => { const indice = daEliminare; setDaEliminare(null); onElimina(indice); }}
        />
      )}
    </div>
  );
}
