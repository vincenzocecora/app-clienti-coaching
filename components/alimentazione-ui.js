'use client';

// Componenti e token unici dell'area Alimentazione (audit grafico
// 2026-12-22, punti A11-A24 approvati da Vincenzo). Una sola regola
// per ogni elemento ripetuto in Generatore unico, Giornate
// Salvate, Database, Report, Crea alimento, cerca web e codice a
// barre: le vecchie regole locali sono sostituite da queste, senza
// override o doppioni.
//
// Variabili globali definite in app/globals.css, riferimenti
// unici in lib/gradiente-bordeaux.js. Grigi di ruolo unici: #555 testo
// secondario scuro, #888 testo/valori secondari, #D8D8D8 bordi
// (--bordo), #F2F2F2 fondi pannello. Eccezioni approvate: #b4b4b4
// bordo pasto/totale/campo e gli stop del gradiente argento.

import PulsanteRefresh from './PulsanteRefresh';
import TastoIndietro from './TastoIndietro';
import SwipeElimina from './SwipeElimina';
import TastoX from './TastoX';
import { BadgeEtichetta } from './Badge';
import { COLORE_BORDEAUX, GRADIENTE_ARGENTO, GRADIENTE_BORDEAUX, GRADIENTE_BORDEAUX_VERTICALE } from '../lib/gradiente-bordeaux';
import { formattaData } from '../lib/scheda';
import { formattaNumeroEsatto } from '../lib/numeri-non-negativi';

export const BORDEAUX = COLORE_BORDEAUX;
export const GRIGIO_SCURO = '#555';
export const GRIGIO_MEDIO = '#888';
export const GRIGIO_FONDO = '#F2F2F2';
export const BORDO = 'var(--bordo)';
export const BORDO_PASTO = '#b4b4b4';
export const GRADIENTE_ALIMENTO = 'linear-gradient(90deg,#4d0000 0,#4d0000 3px,#bebebe 3px,transparent 33%,transparent 100%)';
// Fondo alimento unico: origine e clip sul border-box, dimensione
// piena e niente ripetizione. Senza questa regola il tile del
// gradiente (origine padding-box di default) si ripeteva sotto il
// bordo destro, mostrando un frammento della striscia bordeaux
// sinistra anche a destra della riga.
export const stileFondoAlimento = {
  backgroundImage: GRADIENTE_ALIMENTO,
  backgroundOrigin: 'border-box',
  backgroundClip: 'border-box',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
};
export { GRADIENTE_ARGENTO, GRADIENTE_BORDEAUX, GRADIENTE_BORDEAUX_VERTICALE };

// A11 — riquadro di sezione: bordo bordeaux 2px ovunque
// (Generatore unico, Giornate, Report, Crea).
export const stileRiquadroSezione = {
  border: `2px solid ${BORDEAUX}`,
  borderRadius: 8,
  marginBottom: 8,
  overflow: 'hidden',
  background: 'rgba(255,255,255,.55)',
};
export const stileTitoloSezione = {
  margin: 0,
  background: GRADIENTE_BORDEAUX,
  color: '#fff',
  fontWeight: 700,
  fontSize: 12,
  padding: '5px 9px',
};

export function SezioneAlimentazione({ titolo, style, children }) {
  return (
    <div style={{ ...stileRiquadroSezione, ...style }}>
      <h2 style={stileTitoloSezione}>{titolo}</h2>
      <div style={{ padding: 8 }}>{children}</div>
    </div>
  );
}

// A11/A12 — pasto Generatore: contenitore unico .pasto-generatore
// in globals.css, chiuso pillola e aperto riquadro con testata
// integrata; niente contorno quadrato con intestazione staccata.
// Intestazione pasto unica: fondo argento, titolo 14/800 bordeaux
// stampatello, freccia tendina + totale KCPG a destra (+ eventuale
// × spuntino extra).
export function IntestazionePasto({ titolo, aperto, onToggle, totale, azioneExtra, style }) {
  const contenuto = (
    <>
      {aperto !== undefined && <span aria-hidden="true">{aperto ? '▾' : '▸'} </span>}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titolo}</span>
    </>
  );
  const stileTitolo = {
    flex: 1,
    minWidth: 0,
    textAlign: 'left',
    color: BORDEAUX,
    fontWeight: 800,
    fontSize: 14,
    lineHeight: 1.15,
    textTransform: 'uppercase',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };
  return (
    <div
      className="intestazione-pasto"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: GRADIENTE_ARGENTO,
        ...style,
      }}
    >
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={aperto}
          style={{ ...stileTitolo, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
        >
          {contenuto}
        </button>
      ) : (
        <div style={stileTitolo}>{contenuto}</div>
      )}
      {totale}
      {azioneExtra}
    </div>
  );
}

// A13 — lettere KCPG bordeaux 800 solo nei totali (totali
// Generatore, Giornate Salvate, totale calendario, Totale pasto).
// Le righe ON/OFF macro tengono le lettere nere (RigaMacro).
export function ValoriKCPG({ valori, formatta = (v) => Math.round(v) }) {
  const lettera = { color: BORDEAUX, fontWeight: 800 };
  return (
    <>
      <strong style={lettera}>K</strong>{formatta(valori.kcal)}{'  '}
      <strong style={lettera}>C</strong>{formatta(valori.c)}{'  '}
      <strong style={lettera}>P</strong>{formatta(valori.p)}{'  '}
      <strong style={lettera}>G</strong>{formatta(valori.g)}
    </>
  );
}

// A13 — box totali unico: interno argento, bordo totale #b4b4b4,
// radius 8.
export const stileBoxTotali = {
  background: GRADIENTE_ARGENTO,
  border: `2px solid ${BORDO_PASTO}`,
  borderRadius: 8,
  padding: 9,
  color: '#000',
};

export function BoxTotali({ style, className, children }) {
  return <div className={className} style={{ ...stileBoxTotali, ...style }}>{children}</div>;
}

// A14 — riga macro ON/OFF unica Generatore unico: pillola
// completamente arrotondata, bordo 1px sempre, selezionata con
// box-shadow inset (altezza costante, la selezione non sposta
// nulla), aria-pressed. Lettere KCPG nere.
export function RigaMacro({ nome, valori, selezionata, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selezionata}
      style={{
        textAlign: 'left',
        background: '#fff',
        border: `1px solid ${BORDO}`,
        boxShadow: selezionata ? `inset 0 0 0 5px ${BORDEAUX}` : 'none',
        borderRadius: 'var(--radius-tasto)',
        padding: '6px 9px',
        minHeight: 38,
        boxSizing: 'border-box',
        fontSize: 13,
        cursor: 'pointer',
        color: '#000',
      }}
    >
      <strong style={{ color: BORDEAUX }}>{nome}</strong>{'  '}
      <strong>K</strong>{valori.kcal}{'  '}
      <strong>C</strong>{valori.c}{'  '}<strong>P</strong>{valori.p}{'  '}<strong>G</strong>{valori.g}
    </button>
  );
}

// A17 — btn-azione unico per i bottoni grandi salva: pillola,
// altezza 44, padding 10x4, font 12.
// Varianti: primario bordeaux, secondario bianco/bordeaux,
// trasparente, argento con contorno grigio di sistema #b4b4b4
// (DATABASE ALIMENTI). I +Aggiungi pasto /
// +Crea alimento usano TastoAggiungi variante grigia (Punto 11):
// altezza 30, NON h44.
export const stileBtnAzione = {
  height: 44,
  borderRadius: 'var(--radius-tasto)',
  padding: '10px 4px',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer',
  boxSizing: 'border-box',
};

export function BtnAzione({ variante = 'primario', style, className, children, ...props }) {
  const varianti = {
    primario: { background: GRADIENTE_BORDEAUX, color: '#fff', border: 'none' },
    secondario: { background: '#fff', color: BORDEAUX, border: `1px solid ${BORDEAUX}` },
    trasparente: { background: 'transparent', color: BORDEAUX, border: `1px solid ${BORDEAUX}` },
    argento: { background: GRADIENTE_ARGENTO, color: BORDEAUX, border: `1px solid ${BORDO_PASTO}` },
  };
  return (
    <button
      type="button"
      className={className}
      style={{ ...stileBtnAzione, ...varianti[variante], ...style }}
      {...props}
    >
      {children}
    </button>
  );
}

// A18 — campo unico Alimentazione: h31, font 13, padding 2x8,
// bianco, bordo 1px #b4b4b4, radius 6. Eccezioni fuori da qui:
// grammi h16/h20 (CampoGrammi), padding destro ricerca con barcode,
// sola-lettura distinta (ConfermaAlimentoWeb).
export const stileCampo = {
  height: 31,
  fontSize: 13,
  padding: '2px 8px',
  background: '#fff',
  color: '#000',
  border: `1px solid ${BORDO_PASTO}`,
  borderRadius: 6,
  boxSizing: 'border-box',
};

export function CampoAlimentazione({ style, ...props }) {
  return <input style={{ ...stileCampo, ...style }} {...props} />;
}

// Campo grammi unico su alimento chiaro: testo nero su bianco,
// bordo bordeaux marcato solo se fissato, grigio se libero.
export function CampoGrammi({ fissato = false, altezza = 16, style, ...props }) {
  return (
    <input
      style={{
        width: 44,
        height: altezza,
        lineHeight: 1,
        fontSize: 11,
        padding: '0 3px',
        textAlign: 'center',
        background: '#fff',
        color: '#000',
        border: fissato ? `2px solid ${BORDEAUX}` : `1px solid ${BORDO_PASTO}`,
        borderRadius: 3,
        boxSizing: 'border-box',
        fontWeight: 800,
        ...style,
      }}
      {...props}
    />
  );
}

// A20 — token MOD/matita unici. La × eliminazione e' il componente
// unico components/TastoX.js (Punto 20), anche per la chiusura
// calendario qui sotto.
export function TastoMod({ suBordeaux = false, style, ...props }) {
  return (
    <button
      type="button"
      style={{
        background: 'none',
        border: 'none',
        color: suBordeaux ? '#fff' : GRIGIO_MEDIO,
        fontSize: 12,
        fontWeight: 700,
        lineHeight: 1,
        cursor: 'pointer',
        padding: 0,
        flexShrink: 0,
        ...style,
      }}
      {...props}
    >
      MOD
    </button>
  );
}

// Freccia download SALVA / upload CARICA: unico disegno
// speculare con vaschetta, etichetta stampatello sotto.
// Le misure le passa la superficie: riga Aggiungi/Crea icona
// 17 + SALVA 8 dentro 30px visivi; giornate salvate icona 20
// + CARICA 8.5 nella stessa altezza di prima. Disabilitato
// (giornata vuota): tutto grigio di sistema #888, niente tocco.
export function TastoFrecciaGiornata({ direzione, etichetta, dimensioneIcona, dimensioneTesto, disabilitato = false, style, ...props }) {
  const download = direzione === 'download';
  const colore = disabilitato ? GRIGIO_MEDIO : BORDEAUX;
  return (
    <button
      type="button"
      disabled={disabilitato}
      style={{
        background: 'none',
        border: 'none',
        color: colore,
        padding: 0,
        cursor: disabilitato ? 'default' : 'pointer',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        boxSizing: 'border-box',
        ...style,
      }}
      {...props}
    >
      <svg width={dimensioneIcona} height={dimensioneIcona} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {download ? <path d="M12 3v10M7 9l5 5 5-5" /> : <path d="M12 13V3M7 7l5-5 5 5" />}
        <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
      </svg>
      <span style={{ color: colore, fontSize: dimensioneTesto, fontWeight: 700, lineHeight: 1.1 }}>{etichetta}</span>
    </button>
  );
}

// Matita rinomina giornata: 20px grigia di sistema #555,
// box 1em centrato (inline-flex center) cosi il glifo sta
// perfettamente in linea al centro della riga, mai spostato
// verso il basso da baseline o marginTop.
export function TastoMatita({ style, ...props }) {
  return (
    <button
      type="button"
      style={{
        background: 'none',
        border: 'none',
        color: GRIGIO_SCURO,
        fontSize: 20,
        lineHeight: 1,
        cursor: 'pointer',
        padding: 0,
        flexShrink: 0,
        width: '1em',
        height: '1em',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        verticalAlign: 'middle',
        ...style,
      }}
      {...props}
    >
      ✎
    </button>
  );
}

// Riga alimento unica chiara per TUTTI gli alimenti inseriti:
// striscia bordeaux sottile a sinistra, fondo grigio nel primo
// terzo che sfuma nel trasparente (due terzi trasparenti, niente
// bianco), nome decisamente nero, macro neri a destra; solo
// fissato: macro/etichetta bordeaux e contorno bordeaux. Solo il
// riquadro grammi resta bianco pieno (CampoGrammi). Badge CREATO
// solo creati. Swipe invariato.
export function RigaAlimento({
  nome,
  valori,
  creato = false,
  fissato = false,
  variante = 'riga',
  sottoNome,
  grammi,
  onElimina,
  onDestra,
  etichettaDestra,
  azione,
}) {
  const chip = variante === 'chip';
  return (
    <SwipeElimina
      etichetta={nome}
      raggio={6}
      onElimina={onElimina}
      onDestra={onDestra}
      etichettaDestra={etichettaDestra}
      stileContenitore={chip ? undefined : { marginBottom: 3 }}
      stilePrimoPiano={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: chip ? 12 : 13,
        lineHeight: 1.15,
        padding: chip ? '2px 8px' : '2px 6px',
        ...stileFondoAlimento,
        color: '#000',
        border: `1px solid ${fissato ? BORDEAUX : 'transparent'}`,
        borderRadius: 6,
        boxSizing: 'border-box',
      }}
    >
      <span
        style={{
          flex: chip ? '0 1 auto' : 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontWeight: 700,
        }}
      >
        {nome}
        {sottoNome}
      </span>
      {creato && <BadgeEtichetta>CREATO</BadgeEtichetta>}
      {valori && (
        <span style={{ fontSize: 9, color: fissato ? BORDEAUX : '#000', whiteSpace: 'nowrap', flexShrink: 0 }}>
          {valori}
        </span>
      )}
      {grammi}
      {azione}
    </SwipeElimina>
  );
}

// A19 — suggerimento alimento unico (ricerca Generatore e
// Generatore unico, risultati web): bianco, ellipsis sul nome, valori
// grigio unico #888. Con `grammiBadge` (recenti per pasto e
// ricerca normale) a destra la pillola bordeaux con la sola
// grammatura d'ingresso, es. "60 g".
export function SuggerimentoAlimento({ nome, motivo, valori, nota, grammiBadge, onClick }) {
  const badge = Number(grammiBadge) > 0 ? `${formattaNumeroEsatto(grammiBadge)} g` : null;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        textAlign: 'left',
        background: '#fff',
        color: '#000',
        border: `1px solid ${BORDO}`,
        borderRadius: 'var(--radius-tasto)',
        padding: '7px 9px',
        fontSize: 13,
        cursor: 'pointer',
        boxSizing: 'border-box',
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {nome}
        </strong>
        {motivo && <span style={{ display: 'block', fontSize: 10, color: GRIGIO_SCURO }}>{motivo}</span>}
        {valori && <span style={{ display: 'block', fontSize: 9, color: GRIGIO_MEDIO }}>{valori}</span>}
        {nota && <span style={{ display: 'block', fontSize: 10, color: BORDEAUX }}>{nota}</span>}
      </span>
      {badge && (
        <span style={{ flexShrink: 0, background: BORDEAUX, color: '#fff', borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 800, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
          {badge}
        </span>
      )}
    </button>
  );
}

// A24 — freccia di navigazione unica: chevron nudo bordeaux, area
// di tocco 32, frecce sopra (settimana, mese, Salva DATA). Sostituisce
// il cerchio pieno dei tasti mese.
export function FrecciaNavigazione({ direzione, ariaLabel, onClick }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      style={{
        width: 32,
        height: 32,
        flex: '0 0 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'none',
        border: 'none',
        color: BORDEAUX,
        fontSize: 22,
        fontWeight: 800,
        lineHeight: 1,
        cursor: 'pointer',
        padding: 0,
      }}
    >
      {direzione === 'precedente' ? '‹' : '›'}
    </button>
  );
}

// A15/A16 — CalendarioCliente unico con varianti Salva DATA e
// Generatore unico: scocca argento orizzontale (sostituisce il radiale
// grigio), titolo/frecce/giorni/celle-stati unici. Restano le
// differenze funzionali: legenda e riepilogo solo
// Generatore unico (childrenDopo), Chiudi bianco come
// Annulla (pillola, font 15 dalla classe popup-centrale-annulla),
// frecce Salva DATA sopra nella riga titolo, mai laterali.
// Swipe e click arrivano dai componenti genitori, qui c'è solo la
// presentazione. Punto 4: la cella pronta (primo tocco, in
// Generatore unico e in Salva DATA) ha ovunque lo stesso segno —
// bordo bordeaux 2px, fondo grigio, anello interno bianco — e
// vince sulla giornata già selezionata piena. COACH escluso da
// questo componente, stesso segno nella sua griglia.
export function CalendarioCliente({
  ariaLabel,
  titolo,
  meseTesto,
  frecceNelTitolo = false,
  onMesePrecedente,
  onMeseSuccessivo,
  onChiudiX,
  onSfondoClick,
  larghezzaMax = 360,
  gestoriSwipe,
  stileSlide,
  classeSlide,
  chiaveMese,
  celle,
  childrenDopo,
  testoChiusura,
  onChiusura,
}) {
  const rigaMese = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <FrecciaNavigazione direzione="precedente" ariaLabel="Mese precedente" onClick={onMesePrecedente} />
      <span
        className={frecceNelTitolo ? 'popup-centrale-titolo' : undefined}
        style={{
          flex: 1,
          textAlign: 'center',
          fontSize: 16,
          fontWeight: 800,
          color: frecceNelTitolo ? undefined : BORDEAUX,
          textTransform: 'capitalize',
        }}
      >
        {frecceNelTitolo ? titolo : meseTesto}
      </span>
      <FrecciaNavigazione direzione="successivo" ariaLabel="Mese successivo" onClick={onMeseSuccessivo} />
    </div>
  );
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-popup-centrale="1"
      aria-label={ariaLabel}
      onClick={onSfondoClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        background: 'rgba(0,0,0,.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          background: GRADIENTE_ARGENTO,
          borderRadius: 16,
          padding: '14px 14px 16px',
          maxWidth: larghezzaMax,
          width: '100%',
          maxHeight: 'calc(100dvh - 32px)',
          overflowY: 'auto',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        {frecceNelTitolo ? rigaMese : (
          <div style={{ position: 'relative', textAlign: 'center', marginBottom: 10 }}>
            <div className="popup-centrale-titolo" style={{ fontSize: 16 }}>{titolo}</div>
            {onChiudiX && (
              <TastoX
                variante="chiusura"
                aria-label="Chiudi calendario"
                onClick={onChiudiX}
                style={{ position: 'absolute', right: 0, top: 0, padding: 2 }}
              />
            )}
          </div>
        )}
        <div {...gestoriSwipe} style={{ ...stileSlide, touchAction: 'pan-y', overflow: 'hidden' }}>
          <div key={chiaveMese} className={classeSlide}>
            {!frecceNelTitolo && <div style={{ margin: '12px 0 6px' }}>{rigaMese}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginTop: frecceNelTitolo ? 14 : 0 }}>
              {['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'].map((giorno) => (
                <div key={giorno} style={{ fontSize: 11, fontWeight: 800, color: BORDEAUX }}>{giorno}</div>
              ))}
              {celle.map((cella) => (cella.vuota ? (
                <div key={cella.chiave} />
              ) : (
                <button
                  key={cella.chiave}
                  type="button"
                  onClick={cella.onClick}
                  aria-label={cella.ariaLabel}
                  aria-pressed={cella.selezionata || cella.pronta || undefined}
                  style={{
                    height: 40,
                    background: cella.pronta ? GRIGIO_FONDO : cella.selezionata ? GRADIENTE_BORDEAUX : cella.compilata ? GRIGIO_FONDO : '#fff',
                    color: cella.pronta ? BORDEAUX : cella.selezionata ? '#fff' : cella.altroMese ? GRIGIO_MEDIO : '#000',
                    border: cella.selezionata || cella.pronta || cella.oggi ? `2px solid ${BORDEAUX}` : `1px solid ${BORDO}`,
                    boxShadow: cella.pronta ? 'inset 0 0 0 2px #fff' : undefined,
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: cella.selezionata || cella.pronta ? 800 : 700,
                    position: 'relative',
                    padding: 0,
                    boxSizing: 'border-box',
                  }}
                >
                  {cella.giorno}
                  {cella.compilata && (
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        bottom: 3,
                        transform: 'translateX(-50%)',
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        background: cella.selezionata && !cella.pronta ? '#fff' : GRADIENTE_BORDEAUX,
                      }}
                    />
                  )}
                </button>
              )))}
            </div>
          </div>
        </div>
        {childrenDopo}
        <button
          type="button"
          className="popup-centrale-annulla"
          onClick={onChiusura}
          style={{ width: '100%', marginTop: 14 }}
        >
          {testoChiusura}
        </button>
      </div>
    </div>
  );
}

// A21 — OverlayPagina unico Report/Database/Crea: fondo argento
// orizzontale anche per Crea (sostituisce il bianco piatto), una
// sola barra Indietro/refresh, una sola testata nome-data.
// L'aria-expanded sta sui tasti che aprono l'overlay.
// Blocco A audit safe-area: stesso contenitore-spazio-barra
// dell'Alimentazione, cosi nome/data e contenuto partono
// sotto la barra Indietro fixed (safe-area + 46px + padding
// interno 12px) e non vengono mai coperti.
export function OverlayPagina({ ariaLabel, onIndietro, clienteNome, dataScheda, children }) {
  return (
    <div
      className="contenitore-spazio-barra"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        overflowY: 'auto',
        background: GRADIENTE_ARGENTO,
        backgroundColor: '#fff',
      }}
    >
      <div
        data-barra-superiore="1"
        style={{
          background: GRADIENTE_BORDEAUX_VERTICALE,
          backgroundColor: BORDEAUX,
          padding: '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
        <TastoIndietro variante="barra" onClick={onIndietro} />
        <PulsanteRefresh variante="barra" />
      </div>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
        {clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: BORDEAUX }}>{clienteNome}</div>}
        {dataScheda && (
          <div style={{ fontSize: 12.5, color: GRIGIO_SCURO, margin: '1px 0 12px' }}>
            Programmazione del {formattaData(dataScheda)}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

// A22 — PannelloEsterno unico cerca web / codice a barre: fondo
// #F2F2F2, risultati bianchi, radius 8 pannello / 6 righe, margine
// unico 5 (anche barcode, niente doppio margine).
export function PannelloEsterno({ style, children }) {
  return (
    <div
      style={{
        border: `1px solid ${BORDO}`,
        borderRadius: 8,
        padding: 8,
        marginTop: 5,
        background: GRIGIO_FONDO,
        color: '#000',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// A23 — RigaNutriente unica Database/Report, densità Report:
// padding 7x2, font 14 / sottovoci 12.
export function RigaNutriente({ etichetta, valore, sottovoce = false }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
        padding: '7px 2px',
        borderBottom: `1px solid ${BORDO}`,
        fontSize: sottovoce ? 12 : 14,
      }}
    >
      {sottovoce
        ? <span style={{ color: '#000', fontWeight: 400, marginLeft: 18 }}>{etichetta}</span>
        : <strong style={{ color: '#000' }}>{etichetta}</strong>}
      <span style={{ color: BORDEAUX, whiteSpace: 'nowrap', fontWeight: sottovoce ? 400 : undefined }}>{valore}</span>
    </div>
  );
}
