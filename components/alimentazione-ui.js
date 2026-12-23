'use client';

// Componenti e token unici dell'area Alimentazione (audit grafico
// 2026-12-22, punti A11-A24 approvati da Vincenzo). Una sola regola
// per ogni elemento ripetuto in Generatore, Calcolatrice, Giornate
// Salvate, Database, Report, Crea alimento, cerca web e codice a
// barre: le vecchie regole locali sono sostituite da queste, senza
// override o doppioni.
//
// Variabili globali definite in app/globals.css (altro cantiere):
// qui si usano con fallback, così l'area resta corretta anche prima
// che le variabili arrivino. Grigi di ruolo unici: #555 testo
// secondario scuro, #888 testo/valori secondari, #D8D8D8 bordi
// (--bordo), #F2F2F2 fondi pannello. Eccezioni approvate: #b4b4b4
// bordo pasto/totale/campo e gli stop del gradiente argento.

import PulsanteRefresh from './PulsanteRefresh';
import SwipeElimina from './SwipeElimina';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { formattaData } from '../lib/scheda';

export const BORDEAUX = '#4d0000';
export const GRIGIO_SCURO = '#555';
export const GRIGIO_MEDIO = '#888';
export const GRIGIO_FONDO = '#F2F2F2';
export const BORDO = 'var(--bordo, #D8D8D8)';
export const BORDO_PASTO = '#b4b4b4';
export const VALORI_SU_BORDEAUX = '#e8d6d6';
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
export const GRADIENTE_ARGENTO = 'var(--gradiente-argento, linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%))';
export const GRADIENTE_BORDEAUX_VERTICALE = 'var(--gradiente-bordeaux-verticale, linear-gradient(180deg,#4d0000 0%,#330000 100%))';
export { GRADIENTE_BORDEAUX };

// A11 — riquadro di sezione: bordo bordeaux 2px ovunque
// (Generatore, Calcolatrice, Giornate, Report, Crea).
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

// A11/A12 — contorno pasto grigio 2px radius 8 ovunque (sostituisce
// l'1px del Generatore); intestazione interna argento radius 6.
export const stileContornoPasto = {
  marginBottom: 10,
  border: `2px solid ${BORDO_PASTO}`,
  borderRadius: 8,
  padding: 6,
};

// A12 — intestazione pasto unica: fondo argento, titolo 14/800
// bordeaux stampatello. Variante Calcolatrice: freccia tendina +
// totale KCPG a destra (+ eventuale × spuntino extra).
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
    textTransform: 'uppercase',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: GRADIENTE_ARGENTO,
        borderRadius: 6,
        padding: '4px 8px',
        marginBottom: 4,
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

export function BoxTotali({ style, children }) {
  return <div style={{ ...stileBoxTotali, ...style }}>{children}</div>;
}

// A14 — riga macro ON/OFF unica Generatore/Calcolatrice: bordo 1px
// sempre, selezionata con box-shadow inset (altezza costante, la
// selezione non sposta nulla), aria-pressed. Lettere KCPG nere.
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
        borderRadius: 6,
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

// A17 — btn-azione unico per i bottoni grandi salva: radius 8,
// altezza 44, padding 10x4, font 12 (SALVA DIARIO da radius 6 a 8).
// Varianti: primario bordeaux, secondario bianco/bordeaux,
// trasparente, argento con contorno grigio di sistema #b4b4b4
// (DATABASE ALIMENTI). I +Aggiungi pasto /
// +Crea alimento restano dashed trasparenti bassi, NON h44.
export const stileBtnAzione = {
  height: 44,
  borderRadius: 8,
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

export const stileBtnAggiungi = {
  flex: 1,
  minWidth: 0,
  background: 'transparent',
  color: GRIGIO_SCURO,
  border: `2px dashed ${GRIGIO_MEDIO}`,
  borderRadius: 8,
  padding: '3px 10px',
  fontWeight: 700,
  fontSize: 12,
  cursor: 'pointer',
};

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

// A20 — token ×/MOD/matita unici. La × si adatta alla riga senza
// cambiarne lo spessore (lineHeight 1, niente padding).
export function TastoX({ variante = 'riga', suBordeaux = false, style, ...props }) {
  const chiusura = variante === 'chiusura';
  return (
    <button
      type="button"
      style={{
        background: 'none',
        border: 'none',
        color: chiusura ? BORDEAUX : suBordeaux ? '#fff' : GRIGIO_MEDIO,
        fontSize: chiusura ? 20 : 15,
        fontWeight: 700,
        lineHeight: 1,
        cursor: 'pointer',
        padding: 0,
        flexShrink: 0,
        ...style,
      }}
      {...props}
    >
      ×
    </button>
  );
}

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

export function TastoMatita({ style, ...props }) {
  return (
    <button
      type="button"
      style={{
        background: 'none',
        border: 'none',
        color: BORDEAUX,
        fontSize: 16,
        lineHeight: 1,
        cursor: 'pointer',
        padding: 0,
        flexShrink: 0,
        ...style,
      }}
      {...props}
    >
      ✎
    </button>
  );
}

// A23 — badge CREATO: solo alimenti creati dal cliente (lookup
// alimentiPersonalizzati anche in Generatore e Calcolatrice).
export function BadgeCreato() {
  return (
    <span
      style={{
        flexShrink: 0,
        background: BORDEAUX,
        color: '#fff',
        borderRadius: 999,
        padding: '1px 5px',
        fontSize: 8,
        fontWeight: 800,
        letterSpacing: 0.5,
        lineHeight: 1.4,
      }}
    >
      CREATO
    </span>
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
  azione,
}) {
  const chip = variante === 'chip';
  return (
    <SwipeElimina
      etichetta={nome}
      raggio={chip ? 12 : 6}
      onElimina={onElimina}
      onDestra={onDestra}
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
        borderRadius: chip ? 12 : 6,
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
      {creato && <BadgeCreato />}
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
// Calcolatrice, risultati web): bianco, ellipsis sul nome, valori
// grigio unico #888.
export function SuggerimentoAlimento({ nome, motivo, valori, nota, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        background: '#fff',
        color: '#000',
        border: `1px solid ${BORDO}`,
        borderRadius: 6,
        padding: '7px 9px',
        fontSize: 13,
        cursor: 'pointer',
        boxSizing: 'border-box',
      }}
    >
      <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {nome}
      </strong>
      {motivo && <span style={{ display: 'block', fontSize: 10, color: GRIGIO_SCURO }}>{motivo}</span>}
      {valori && <span style={{ fontSize: 9, color: GRIGIO_MEDIO }}>{valori}</span>}
      {nota && <span style={{ display: 'block', fontSize: 10, color: BORDEAUX }}>{nota}</span>}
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
// Calcolatrice: scocca argento orizzontale (sostituisce il radiale
// grigio), titolo/frecce/giorni/celle-stati unici. Restano le
// differenze funzionali: legenda e riepilogo solo
// Calcolatrice (childrenDopo), Chiudi bianco come
// Annulla (radius 10, font 15 dalla classe popup-centrale-annulla),
// frecce Salva DATA sopra nella riga titolo, mai laterali.
// Swipe e click arrivano dai componenti genitori, qui c'è solo la
// presentazione: in Calcolatrice la cella pronta (primo tocco,
// dati mostrati) ha bordo bordeaux e anello interno, distinta
// dalla giornata già selezionata piena. COACH escluso.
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
                    background: cella.selezionata ? GRADIENTE_BORDEAUX : cella.pronta || cella.compilata ? GRIGIO_FONDO : '#fff',
                    color: cella.selezionata ? '#fff' : cella.pronta ? BORDEAUX : cella.altroMese ? GRIGIO_MEDIO : '#000',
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
                        background: cella.selezionata ? '#fff' : GRADIENTE_BORDEAUX,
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
export function OverlayPagina({ ariaLabel, onIndietro, clienteNome, dataScheda, children }) {
  return (
    <div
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
        style={{
          background: GRADIENTE_BORDEAUX_VERTICALE,
          backgroundColor: BORDEAUX,
          padding: '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'sticky',
          top: 0,
          zIndex: 5,
        }}
      >
        <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
        <button
          type="button"
          data-indietro="1"
          onClick={onIndietro}
          style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}
        >
          ‹ Indietro
        </button>
        <PulsanteRefresh style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }} />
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
