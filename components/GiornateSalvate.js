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
import { formattaData, formattaMeseAnno, giorniNelMese, isoDaData } from '../lib/date-orari';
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
// dalle classi popup-centrale*). Calendario Salva DATA:
// CalendarioCliente unico (alimentazione-ui), scocca argento,
// frecce chevron sopra nella riga titolo, Annulla bianco.


function isoOggi() {
  return isoDaData(new Date());
}

// Flusso unico "Salva diario su oggi/data", usato dalle giornate
// salvate e dalla giornata corrente di Generatore e Calcolatrice.
// Punto 4, calendari a griglia a due tocchi come COACH e macro:
// su DATA il primo tocco rende il giorno pronto e mostra l'avviso
// di sovrascrittura nel calendario, il secondo tocco sullo stesso
// giorno salva; un altro giorno o il cambio mese ricominciano dal
// primo tocco. Niente pop-up centrale dopo il calendario: resta
// solo per OGGI, dove non c'è un calendario.
export function PopupSalvaDiario({ giornata, modoIniziale, onChiudi, onSalvaDiario }) {
  const [mese, setMese] = useState(() => (modoIniziale === 'DATA' ? new Date() : null));
  const conferma = modoIniziale === 'OGGI' ? isoOggi() : null;
  const [dataPronta, setDataPronta] = useState(null);
  const [slideMese, setSlideMese] = useState(0);
  const cambiaMese = (delta) => {
    setDataPronta(null);
    setSlideMese(delta);
    setMese((v) => (v ? new Date(v.getFullYear(), v.getMonth() + delta, 1) : v));
  };
  const swipeMese = useSwipeMese(cambiaMese);
  useBloccoScrollPopupCentrale(Boolean(mese));

  if (conferma) {
    return (
      <ConfermaCentrale
        titolo={`Salvare nel diario del ${formattaData(conferma)}?`}
        sottotitolo="Altri dati segnati nel diario di questa data saranno sovrascritti."
        onAnnulla={onChiudi}
        onConferma={() => { const data = conferma; onChiudi(); onSalvaDiario(giornata, data); }}
      />
    );
  }
  if (!mese) return null;
  const vuote = (new Date(mese.getFullYear(), mese.getMonth(), 1).getDay() + 6) % 7;
  // Giorni reali: 29 febbraio solo anni bisestili.
  const celle = [
    ...Array.from({ length: vuote }, (_, i) => ({ chiave: `vuoto-${i}`, vuota: true })),
    ...Array.from({ length: giorniNelMese(mese.getFullYear(), mese.getMonth() + 1) }, (_, i) => i + 1).map((giorno) => {
      const data = isoDaData(new Date(mese.getFullYear(), mese.getMonth(), giorno));
      return {
        chiave: data,
        giorno,
        selezionata: data === isoOggi(),
        pronta: data === dataPronta,
        oggi: data === isoOggi(),
        ariaLabel: `${formattaData(data)}${data === dataPronta ? ', tocca di nuovo per salvare nel diario' : ', tocca per preparare il salvataggio nel diario'}`,
        onClick: () => {
          if (swipeMese.clickBloccato()) return;
          if (data !== dataPronta) { setDataPronta(data); return; }
          onChiudi();
          onSalvaDiario(giornata, data);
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
                <div style={{ display: 'flex', alignItems: 'center', lineHeight: 1 }}>
                  <TestoScorrevole attivo={nome.length > 25} style={{ flex: '0 1 auto', color: BORDEAUX, fontWeight: 700 }}>{nome}</TestoScorrevole>
                  {onSalvaDiario && ['OGGI', 'DATA'].map((etichetta) => (
                    <IconaDiario key={etichetta} etichetta={etichetta} onClick={() => setDiario({ giornata, modo: etichetta })} />
                  ))}
                  {onRinomina && (
                    <TastoMatita onClick={() => { setDaRinominare(indiceOriginale); setNuovoNome(giornata.titolo || giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ marginLeft: 6 }} />
                  )}
                  {onModifica && (
                    <TastoMod onClick={() => setDaModificare(giornata)} aria-label="Apri giornata in modifica" style={{ marginLeft: 'auto' }} />
                  )}
                  {onElimina && (
                    <TastoX onClick={() => setDaEliminare(indiceOriginale)} aria-label="Elimina giornata" style={{ marginLeft: 8 }} />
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
