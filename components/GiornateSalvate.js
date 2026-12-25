'use client';

import { useMemo, useState } from 'react';
import Tendina from './Tendina';
import ConfermaCentrale from './ConfermaCentrale';
import { ConfermaEliminaCentrale } from './ConfermaEliminazione';
import TestoScorrevole from './TestoScorrevole';
import {
  formattaGrammiEsatti,
  formattaInteroPreciso,
  nomePastoMostrato,
  normalizzaGiornataSalvata,
} from '../lib/giornate-salvate';
import { formattaData, formattaMeseAnno, giorniNelMese, isoDaData, meseDaDataIso } from '../lib/date-orari';
import { useSwipeMese } from '../lib/swipe-mese-calendario';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import {
  BORDO,
  BORDEAUX,
  CalendarioCliente,
  CampoAlimentazione,
  GRIGIO_SCURO,
  TastoMatita,
  TastoMod,
  ValoriKCPG,
  stileRiquadroSezione,
  stileTitoloSezione,
} from './alimentazione-ui';
import TastoX from './TastoX';

// Componente unico GIORNATE SALVATE per Generatore unico:
// stesse caratteristiche in entrambe le sezioni (tendina chiusa a
// ogni ingresso, recenti in alto, titolo scorrevole oltre 25
// caratteri, floppy con salva sotto al posto del calendario DATA
// eliminato, matita rinomina il solo titolo (la riga
// macro collegata resta intatta) al posto di ON/OFF e puntino,
// MOD grigio a sinistra della X a fondo destra, righino
// tra le giornate, pasti Titlecase con vuoti nascosti, macro sotto
// il titolo a 4px). Anche i pop-up (diario, rinomina, elimina,
// apri in modifica) vivono qui una volta sola, con testi uniformi.
//
// Pop-up centrali: ConfermaCentrale unico (titolo nero grassetto,
// sottotitolo grigio, Annulla bianco e Conferma/Elimina bordeaux
// dalle classi popup-centrale*). Calendario Salva DATA:
// CalendarioCliente unico (alimentazione-ui), scocca argento,
// frecce chevron sopra nella riga titolo, Annulla bianco.


function isoOggi() {
  return isoDaData(new Date());
}

// Flusso unico "Salva diario su data", usato dalle giornate
// salvate e dalla giornata corrente di Generatore unico.
// Punto 4, calendari a griglia a due tocchi come COACH e macro:
// il primo tocco rende il giorno pronto e mostra l'avviso
// di sovrascrittura nel calendario, il secondo tocco sullo stesso
// giorno salva; un altro giorno o il cambio mese ricominciano dal
// primo tocco. Niente pop-up centrale dopo il calendario.
export function PopupSalvaDiario({ giornata, onChiudi, onSalvaDiario, dataIniziale }) {
  // Apre sul mese visualizzato nel Generatore (dataIniziale): salvare
  // sulla stessa data è il percorso normale, non un'eccezione.
  const [mese, setMese] = useState(() => meseDaDataIso(dataIniziale));
  const [dataPronta, setDataPronta] = useState(null);
  const [slideMese, setSlideMese] = useState(0);
  const cambiaMese = (delta) => {
    setDataPronta(null);
    setSlideMese(delta);
    setMese((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1));
  };
  const swipeMese = useSwipeMese(cambiaMese);
  useBloccoScrollPopupCentrale(true);

  const vuote = (new Date(mese.getFullYear(), mese.getMonth(), 1).getDay() + 6) % 7;
  // Giorni reali: 29 febbraio solo anni bisestili.
  const celle = [
    ...Array.from({ length: vuote }, (_, i) => ({ chiave: `vuoto-${i}`, vuota: true })),
    ...Array.from({ length: giorniNelMese(mese.getFullYear(), mese.getMonth() + 1) }, (_, i) => i + 1).map((giorno) => {
      const data = isoDaData(new Date(mese.getFullYear(), mese.getMonth(), giorno));
      return {
        chiave: data,
        giorno,
        selezionata: data === (dataIniziale || isoOggi()),
        pronta: data === dataPronta,
        oggi: data === isoOggi(),
        ariaLabel: `${formattaData(data)}${data === dataPronta ? ', tocca di nuovo per salvare nel diario' : ', tocca per preparare il salvataggio nel diario'}`,
        onClick: () => {
          if (swipeMese.clickBloccato()) return;
          if (data !== dataPronta) { setDataPronta(data); return; }
          // Chiusura affidabile: salva, poi chiudi sempre una volta.
          try { onSalvaDiario(giornata, data); } finally { onChiudi(); }
        },
      };
    }),
  ];
  return (
    <CalendarioCliente
      ariaLabel="Scegli la data del diario"
      titolo={formattaMeseAnno(mese)}
      frecceNelTitolo
      onMesePrecedente={() => cambiaMese(-1)}
      onMeseSuccessivo={() => cambiaMese(1)}
      gestoriSwipe={swipeMese.gestori}
      stileSlide={swipeMese.stileSlide}
      classeSlide={slideMese > 0 ? 'slide-mese-avanti' : slideMese < 0 ? 'slide-mese-indietro' : undefined}
      chiaveMese={`${mese.getFullYear()}-${mese.getMonth()}`}
      celle={celle}
      testoChiusura="Annulla"
      onChiusura={onChiudi}
      childrenDopo={(
        <div role="status" style={{ color: GRIGIO_SCURO, fontSize: 12, lineHeight: 1.35, marginTop: 10, minHeight: 49 }}>
          {dataPronta
            ? `Salvare nel diario del ${formattaData(dataPronta)}? Altri dati segnati nel diario di questa data saranno sovrascritti. Tocca di nuovo lo stesso giorno per salvare.`
            : 'Tocca un giorno per preparare il salvataggio. Altri dati segnati nel diario di quella data saranno sovrascritti.'}
        </div>
      )}
    />
  );
}

// Tasto unico salva su data nelle giornate salvate: floppy con
// scritto salva sotto, al posto del calendario DATA eliminato,
// sulla riga del titolo; stesso tocco apre il calendario.
function TastoSalvaData({ onClick }) {
  return (
    <button type="button" data-bounce="1" aria-label="Salva diario su data" onClick={onClick} style={{ background: 'none', border: 'none', padding: 0, marginLeft: 6, cursor: 'pointer', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', width: 34 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l5 5v13H5z" fill="none" stroke="#4d0000" strokeWidth="2" strokeLinejoin="round" /><path d="M8 3v6h9V3" fill="none" stroke="#4d0000" strokeWidth="2" strokeLinejoin="round" /><rect x="8" y="14" width="8" height="6" fill="#4d0000" /></svg>
      <span style={{ color: BORDEAUX, fontSize: 9, fontWeight: 700, lineHeight: 1.1 }}>salva</span>
    </button>
  );
}

export default function GiornateSalvate({ giornate, risolviAlimento, onModifica, onElimina, onRinomina, onSalvaDiario, dataSelezionata, style }) {
  // Tendina sempre chiusa a ogni ingresso nella sezione: lo stato
  // nasce chiuso a ogni montaggio e non viene persistito.
  const [aperte, setAperte] = useState(false);
  const [diario, setDiario] = useState(null); // giornata da salvare su data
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


  return (
    <div style={{ ...stileRiquadroSezione, ...style }}>
      <button type="button" onClick={() => setAperte(!aperte)} aria-expanded={aperte} style={{ ...stileTitoloSezione, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}>
        {aperte ? '▾' : '▸'} GIORNATE SALVATE ({elenco.length})
      </button>
      <Tendina aperto={aperte}>
        <div style={{ padding: 8 }}>
          {elenco.map(({ giornata, indiceOriginale }, posizione) => {
            const nome = giornata.titolo || giornata.riga || 'Giornata';
            return (
              <div key={indiceOriginale} style={{ marginBottom: 8, fontSize: 12.5, ...(posizione > 0 ? { borderTop: `1px solid ${BORDO}`, paddingTop: 8 } : {}) }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', lineHeight: 1 }}>
                  <TestoScorrevole attivo={nome.length > 25} style={{ flex: '0 1 auto', color: BORDEAUX, fontWeight: 700, marginTop: 9 }}>{nome}</TestoScorrevole>
                  {onSalvaDiario && <TastoSalvaData onClick={() => setDiario(giornata)} />}
                  {onRinomina && (
                    <TastoMatita onClick={() => { setDaRinominare(indiceOriginale); setNuovoNome(giornata.titolo || giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ marginLeft: 6, marginTop: 8 }} />
                  )}
                  {onModifica && (
                    <TastoMod onClick={() => setDaModificare(giornata)} aria-label="Apri giornata in modifica" style={{ marginLeft: 'auto', marginTop: 10 }} />
                  )}
                  {onElimina && (
                    <TastoX onClick={() => setDaEliminare(indiceOriginale)} aria-label="Elimina giornata" style={{ marginLeft: 8, marginTop: 9 }} />
                  )}
                </div>
                <div style={{ lineHeight: 1.15, marginTop: 4, marginBottom: 4 }}>
                  <ValoriKCPG valori={giornata.totali} formatta={formattaInteroPreciso} />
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
          giornata={diario}
          dataIniziale={dataSelezionata}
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
          <CampoAlimentazione value={nuovoNome} onChange={(e) => setNuovoNome(e.target.value)} aria-label="Nuovo nome giornata" style={{ width: '100%', marginTop: 14 }} />
        </ConfermaCentrale>
      )}
      {daEliminare !== null && (
        <ConfermaEliminaCentrale
          titolo="Eliminare la giornata?"
          sottotitolo="Sarà eliminata definitivamente."
          onAnnulla={() => setDaEliminare(null)}
          onConferma={() => { const indice = daEliminare; setDaEliminare(null); onElimina(indice); }}
        />
      )}
    </div>
  );
}
