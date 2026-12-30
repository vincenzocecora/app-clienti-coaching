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
  TastoFrecciaGiornata,
  TastoMatita,
  ValoriKCPG,
} from './alimentazione-ui';
import TastoX from './TastoX';

// Componente unico GIORNATE SALVATE per Generatore unico:
// stesse caratteristiche in entrambe le sezioni (tendina chiusa a
// ogni ingresso, recenti in alto, titolo in zona con tetto fisso
// scorrevole solo su overflow reale, matita grigia rinomina il solo titolo (la riga
// macro collegata resta intatta) subito dopo il titolo, freccia
// upload CARICA a destra al posto di MOD (eliminato: CARICA
// carica in qualsiasi giorno, anche quello aperto) prima della
// X a fondo destra, righino tra le giornate, pasti Titlecase con
// vuoti nascosti, macro sotto il titolo a 4px). Anche i pop-up
// (diario, rinomina, elimina) vivono qui una volta sola, con
// testi uniformi.
//
// Pop-up centrali: ConfermaCentrale unico (titolo nero grassetto,
// sottotitolo grigio, Annulla bianco e Conferma/Elimina bordeaux
// dalle classi popup-centrale*). Calendario Salva DATA:
// CalendarioCliente unico (alimentazione-ui), scocca argento,
// frecce chevron sopra nella riga titolo, Annulla bianco.


function isoOggi() {
  return isoDaData(new Date());
}

// Flusso unico CARICA su data, usato solo dalle giornate
// salvate: la giornata corrente non ha piu SALVA IN DATA.
// Punto 4, calendari a griglia a due tocchi come COACH e macro:
// il primo tocco rende il giorno pronto e mostra l'avviso
// di sovrascrittura nel calendario, il secondo tocco sullo stesso
// giorno salva; un altro giorno o il cambio mese ricominciano dal
// primo tocco. Niente pop-up centrale dopo il calendario.
function PopupSalvaDiario({ giornata, onChiudi, onSalvaDiario, dataIniziale }) {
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

// Tasto unico CARICA nelle giornate salvate: freccia upload
// con CARICA sotto, a destra sulla riga del titolo al posto di
// MOD e prima della X, stessa dimensione del tasto SALVA
// (icona 17, testo 8, larghezza 34px); il tocco apre il
// calendario per caricare la giornata nel diario della data
// scelta, anche quella attualmente aperta.
function TastoUploadCarica({ onClick }) {
  return (
    <TastoFrecciaGiornata
      direzione="upload"
      etichetta="CARICA"
      dimensioneIcona={17}
      dimensioneTesto={8}
      data-bounce="1"
      aria-label="Carica giornata nel diario su data"
      onClick={onClick}
      style={{ marginLeft: 'auto', width: 34 }}
    />
  );
}

export default function GiornateSalvate({ giornate, risolviAlimento, onElimina, onRinomina, onSalvaDiario, dataIniziale, style }) {
  // Tendina sempre chiusa a ogni ingresso nella sezione: lo stato
  // nasce chiuso a ogni montaggio e non viene persistito.
  const [aperte, setAperte] = useState(false);
  const [diario, setDiario] = useState(null); // giornata da caricare su data
  const [daEliminare, setDaEliminare] = useState(null); // indice originale
  const [daRinominare, setDaRinominare] = useState(null); // indice originale
  const [nuovoNome, setNuovoNome] = useState('');

  const elenco = useMemo(
    () => (giornate || [])
      .map((giornata, indiceOriginale) => ({ giornata: normalizzaGiornataSalvata(giornata, risolviAlimento), indiceOriginale }))
      .reverse(),
    [giornate, risolviAlimento],
  );

  if (!elenco.length) return null;


  return (
    <div className="giornate-salvate tendina-pillola-riquadro" style={style}>
      <button type="button" className="titolo-giornate-salvate" onClick={() => setAperte(!aperte)} aria-expanded={aperte}>
        {aperte ? '▾' : '▸'} GIORNATE SALVATE ({elenco.length})
      </button>
      <Tendina aperto={aperte}>
        <div style={{ padding: 8 }}>
          {elenco.map(({ giornata, indiceOriginale }, posizione) => {
            const nome = giornata.titolo || giornata.riga || 'Giornata';
            return (
              <div key={giornata.copiaId || indiceOriginale} style={{ marginBottom: 8, fontSize: 12.5, ...(posizione > 0 ? { borderTop: `1px solid ${BORDO}`, paddingTop: 8 } : {}) }}>
                {/* Riga titolo: tutto centrato verticalmente in
                    linea (alignItems center, nessun marginTop):
                    titolo, matita, CARICA a destra, X. Zona titolo
                    con tetto fisso (riga meno matita/CARICA/X e
                    spazi): scorre solo li dentro su overflow reale,
                    mai oltre 25 caratteri a vuoto; titolo corto
                    fermo con matita subito dopo, titolo lungo non
                    spinge ne copre matita e CARICA fissi. */}
                <div style={{ display: 'flex', alignItems: 'center', lineHeight: 1 }}>
                  <TestoScorrevole style={{ flex: '0 1 auto', maxWidth: 'calc(100% - 92px)', color: BORDEAUX, fontWeight: 700 }}>{nome}</TestoScorrevole>
                  {onRinomina && (
                    <TastoMatita onClick={() => { setDaRinominare(indiceOriginale); setNuovoNome(giornata.titolo || giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ marginLeft: 6 }} />
                  )}
                  {onSalvaDiario && <TastoUploadCarica onClick={() => setDiario(giornata)} />}
                  {onElimina && (
                    <TastoX onClick={() => setDaEliminare(indiceOriginale)} aria-label="Elimina giornata" style={{ marginLeft: onSalvaDiario ? 8 : 'auto' }} />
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
          dataIniziale={dataIniziale}
          onChiudi={() => setDiario(null)}
          onSalvaDiario={onSalvaDiario}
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
