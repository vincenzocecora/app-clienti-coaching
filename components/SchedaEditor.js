'use client';

import {
  ATTREZZI_CARDIO, BIA_CAMPI, BIA_LABEL, BIA_UNITA, CIRCONFERENZE, CIRCONFERENZE_LABEL,
  INTEGRATORI, PEN_RES, PLICHE, PLICHE_LABEL, TECNICHE, TECNICHE_SPIEGAZIONE,
  TEMPI_CARDIO, VELOCITA, calcolaBMI, calcolaEta, calcoloSettimane, suggerimentoCaricoSettimana, programmaPrecedenteUltimaSettimana, jacksonPollock, kcalDaMacro, maiuscolaIniziale, massaMagraBIA, tecnicheSelezionate, nomeTecnica,
  settimanaAssolutaDaSelezionata, settimanaProgrammaSelezionata, selezioniConSettimanaProgramma, valoreCaricoSettimana, esercizioConCaricoSettimana,
  colonneAttivazioneDefaticamento, valoreCardioSenzaPrefisso, minutiCardio, STILE_INTESTAZIONE_INC_RES,
} from '../lib/scheda';
import { RigaMassaGrassaRange, RiquadroPlicometria, RiquadroPlicometriaSenzaSesso, valoreDatiPulito } from './DatiScheda';
import CampoMultiriga from './CampoMultiriga';
import NoteGenerali from './NoteGenerali';
import { TendinaAndamentoPeso } from './AndamentoPeso';
import { ConfermaEliminaCentrale, ConfermaEliminaRiga } from './ConfermaEliminazione';
import SelezioneSettimana from './SelezioneSettimana';
import { useEffect, useRef, useState } from 'react';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import PopupSulPosto from './PopupSulPosto';
import MenuSelezione, { STILE_MENU_SELEZIONE, useTastieraOpzioni } from './MenuSelezione';
import TastoAggiungi from './TastoAggiungi';
import TastoX from './TastoX';
import StatoVuoto from './StatoVuoto';
import { Z_POPUP_SUL_POSTO } from '../lib/popup-sul-posto';
import { dataCivileRomaIso, dataValidaOvuota, oraValida } from '../lib/date-orari';
import { direzioneSwipeMese, spostaDataMesi } from '../lib/swipe-mese-calendario';
// Orario del prossimo check: stessi orari 07:00-21:00 ogni 30 minuti
// del calendario COACH, definizione unica in lib/calendario-coach.
import { ORARI_MEZZORA } from '../lib/calendario-coach';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { programmiPrecedentiPerTastoP } from '../lib/programma-precedente';
import { SEGNO_CAMPO_DA_COMPILARE, formattaNumero, numeroConVirgola } from '../lib/numeri-non-negativi';


// Audit grafico coach (B1-B9), editor: preset MENU pop-up
// sul posto (pennello, inverti programma) scocca unica bianca
// bordo #D8D8D8 radius 10 padding 8 ombra unica, opzioni 32
// padding 8 pillola, primario gradiente bordeaux/testo
// bianco, secondario bianco/bordeaux; eccezione dichiarata
// pennello radius 12. Grigi ruolo #555/#888/#D8D8D8/#F2F2F2.
// Radius 6 controlli, 8 card/celle, 10 pop-up/bolle, 999
// pill/badge, eccezioni checkbox 3 e pennello 12; altezze
// opzione/tasto 32, aggiungi editor 30, P 30x38; proporzioni
// editor intatte (eccezione dichiarata barra 42/icone 32).
// Font 13 titoli, 12 corpo, 11 secondario, 10 dettaglio, 9
// meta; eccezioni P dinamico, lettera programma. Divisore testa
// h4 radius 999; separatore tra programmi h10 dichiarato forte.
// × editor: componente unico TastoX (Punto 20), compatta 11 nelle
// righe e riga 15 per la programmazione, bordeaux su chiaro.
// Punto 5: scocca menu unica in components/MenuSelezione.js (pennello radius 12 eccezione dichiarata).

// Campo data editor: tap = picker nativo di sempre; swipe
// orizzontale sul campo = un mese avanti/indietro (stessa
// regola swipe mese-mese di ogni calendario), giorno
// conservato/limitato ai giorni reali. Campo vuoto: base oggi.
// Gesto verticale libero (scroll pagina), click dopo swipe
// ignorato così il picker non si apre per sbaglio.
function CampoDataSwipe({ value, onChange, style }) {
  const toccoRef = useRef(null);
  const bloccaClickRef = useRef(0);
  return (
    <input
      type="date"
      value={value}
      onChange={onChange}
      style={{ touchAction: 'pan-y', ...style }}
      onTouchStart={(e) => { const t = e.touches?.[0]; toccoRef.current = t ? { x: t.clientX, y: t.clientY } : null; }}
      onTouchEnd={(e) => {
        const inizio = toccoRef.current;
        toccoRef.current = null;
        const t = e.changedTouches?.[0];
        if (!inizio || !t) return;
        const delta = direzioneSwipeMese(t.clientX - inizio.x, t.clientY - inizio.y);
        if (!delta) return;
        e.preventDefault();
        bloccaClickRef.current = Date.now() + 400;
        const base = dataValidaOvuota(value) || dataCivileRomaIso();
        onChange({ target: { value: spostaDataMesi(base, delta) } });
      }}
      onTouchCancel={() => { toccoRef.current = null; }}
      onClick={(e) => { if (Date.now() < bloccaClickRef.current) e.preventDefault(); }}
    />
  );
}

// Editor completo della scheda. `dati` è l'oggetto JSON, `onChange(nuoviDati)` lo aggiorna.
// Nessun campo è obbligatorio (salvataggio parziale, Fase 0 punto 6).
// `programmiCopiati` è il programma copiato da un'altra scheda (solo sezione 6),
// mostrato come appunto: i tasti Copia/Incolla stanno a fondo pagina.
export default function SchedaEditor({ dati, onChange, programmiCopiati, programmiPrecedenti, onEliminaProgrammazione, pesiCliente, settimaneSelezionate, onSettimaneSelezionateChange }) {
  const lettere = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const [settimaneInterne, setSettimaneInterne] = useState({});
  // Selezione settimane per lettera programma, limitata alle
  // settimane esistenti e condivisa con ANTEPRIMA CLIENTE/PDF
  // quando la pagina coach la passa dall'esterno.
  const settimane = settimaneSelezionate ?? settimaneInterne;
  const setSettimane = onSettimaneSelezionateChange || setSettimaneInterne;
  const [precedenteAperto, setPrecedenteAperto] = useState(null);
  const [popUpPennello, setPopUpPennello] = useState(null);
  const [popUpInverti, setPopUpInverti] = useState(null);
  const [ancoraInverti, setAncoraInverti] = useState(null);
  const [rigaCopiata, setRigaCopiata] = useState(null);
  // Punto 3: riga piccola = Elimina/Annulla sul posto; programma
  // intero = pop-up centrale.
  const [confermaEliminaRiga, setConfermaEliminaRiga] = useState(null);
  const [programmaDaEliminare, setProgrammaDaEliminare] = useState(null);
  const timerPennelloRef = useRef(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('app-clienti-coaching-riga-esercizio-copiata');
      if (raw) setRigaCopiata(JSON.parse(raw));
    } catch { /* copia illeggibile: si ignora */ }
    return () => { if (timerPennelloRef.current) clearTimeout(timerPennelloRef.current); };
  }, []);
  const chiudiPopUpPennello = () => {
    if (timerPennelloRef.current) clearTimeout(timerPennelloRef.current);
    timerPennelloRef.current = null;
    setPopUpPennello(null);
  };
  useChiusuraClickFuori(() => { chiudiPopUpPennello(); setPopUpInverti(null); });
  const apriPopUpPennello = (pi, ei, ev) => {
    if (popUpPennello?.pi === pi && popUpPennello?.ei === ei) {
      chiudiPopUpPennello();
      return;
    }
    if (timerPennelloRef.current) clearTimeout(timerPennelloRef.current);
    setPopUpPennello({ pi, ei, elemento: ev.currentTarget });
  };
  const calcolo = calcoloSettimane(dati.dataScheda, dati.prossimoCheck?.data);
  const { numeroSettimane, settimanaCorrente, settimanaAssolutaCorrente, senzaProssimoCheck } = calcolo;
  const set = (patch) => onChange({ ...dati, ...patch });
  const setSotto = (chiave, patch) => set({ [chiave]: { ...dati[chiave], ...patch } });

  const eta = calcolaEta(dati.anagrafica?.dataNascita);
  const jp = jacksonPollock(dati.pliche || {}, dati.sesso, eta, dati.anagrafica?.peso);
  const tecniche = tecnicheSelezionate(dati);
  const bmi = calcolaBMI(dati.anagrafica?.peso, dati.anagrafica?.altezza);
  const massaMagraAutomatica = massaMagraBIA(dati.anagrafica?.peso, dati.bia?.fm);
  // Punto 9 B: pulizia solo uscendo dal campo, mai mentre si digita.
  const pulisciAllUscita = (valore, applica) => {
    if (valore == null || String(valore).trim() === '') return;
    if (Number.isFinite(numeroConVirgola(valore))) applica(valoreDatiPulito(valore));
  };
  const campoNumeroDati = ({ etichetta, valore, unita, onChange, interaRiga = false, automatica = false }) => (
    <div className={interaRiga ? 'campo-dati-editor campo-dati-intera-riga' : 'campo-dati-editor'}>
      <label>{etichetta}{automatica ? <span className="nota-automatica"> automatica</span> : null}</label>
      <div className="campo-con-unita">
        <input
          inputMode="decimal"
          value={valore}
          readOnly={automatica}
          onChange={automatica ? undefined : (e) => onChange(e.target.value)}
          onBlur={automatica ? undefined : () => pulisciAllUscita(valore, onChange)}
          placeholder={automatica ? '—' : '•'}
          aria-label={etichetta}
        />
        {unita ? <span className="unita-fissa" aria-hidden="true">{unita}</span> : null}
      </div>
    </div>
  );

  const aggiornaRiga = (sezione, i, patch) => {
    const righe = [...dati[sezione]];
    righe[i] = { ...righe[i], ...patch };
    set({ [sezione]: righe });
  };
  const aggiungiRiga = (sezione, riga) => set({ [sezione]: [...dati[sezione], riga] });
  const rimuoviRiga = (sezione, i) => set({ [sezione]: dati[sezione].filter((_, k) => k !== i) });

  const aggiornaEsercizio = (pi, ei, patch) => {
    const programmi = dati.programmi.map((pr, k) =>
      k === pi ? { ...pr, esercizi: pr.esercizi.map((e, j) => (j === ei ? { ...e, ...patch } : e)) } : pr,
    );
    set({ programmi });
  };
  const copiaRigaPennello = () => {
    const esercizio = dati.programmi?.[popUpPennello.pi]?.esercizi?.[popUpPennello.ei] || {};
    const { nome, kg, repChiuse, settimane, ...resto } = esercizio;
    const copia = JSON.parse(JSON.stringify(resto));
    setRigaCopiata(copia);
    try { window.localStorage.setItem('app-clienti-coaching-riga-esercizio-copiata', JSON.stringify(copia)); } catch { /* spazio non disponibile */ }
    chiudiPopUpPennello();
  };
  const incollaRigaPennello = () => {
    if (!rigaCopiata) return;
    const nomeAttuale = dati.programmi?.[popUpPennello.pi]?.esercizi?.[popUpPennello.ei]?.nome || '';
    const incollata = JSON.parse(JSON.stringify(rigaCopiata));
    const { nome, kg, repChiuse, settimane, ...valoriRiga } = incollata;
    aggiornaEsercizio(popUpPennello.pi, popUpPennello.ei, { set: '', rep: '', rec: '', tecnica: '', ...valoriRiga, nome: nomeAttuale });
    chiudiPopUpPennello();
  };
  const tastieraPennello = useTastieraOpzioni({
    aperto: Boolean(popUpPennello),
    opzioni: [{ valore: 'copia', etichetta: 'Copia' }, { valore: 'incolla', etichetta: 'Incolla', disabilitata: !rigaCopiata }],
    indiceIniziale: 0,
    onChiudi: chiudiPopUpPennello,
    onScegli: (o) => (o.valore === 'copia' ? copiaRigaPennello() : incollaRigaPennello()),
  });
  const opzioniInverti = (dati.programmi || []).map((altro, ai) => ({ valore: ai, etichetta: altro.nome })).filter((o) => o.valore !== popUpInverti);
  const invertiProgramma = (ai) => {
    const pi = popUpInverti;
    const programmi = dati.programmi.map((p) => ({ ...p }));
    const tmp = { ...programmi[pi], nome: programmi[ai].nome };
    programmi[pi] = { ...programmi[ai], nome: programmi[pi].nome };
    programmi[ai] = tmp;
    set({ programmi });
    setPopUpInverti(null);
  };
  const tastieraInverti = useTastieraOpzioni({
    aperto: popUpInverti != null && (dati.programmi || []).length > 1,
    opzioni: opzioniInverti,
    indiceIniziale: 0,
    onChiudi: () => setPopUpInverti(null),
    onScegli: (o) => invertiProgramma(o.valore),
  });

  const [trascinata, setTrascinata] = useState(null);
  const spostaRiga = (pi, da, a) => {
    if (da === a) return;
    const programmi = dati.programmi.map((pr) => ({ ...pr, esercizi: [...(pr.esercizi || [])] }));
    const [riga] = programmi[pi].esercizi.splice(da, 1);
    if (!riga) return;
    if (a < 0 && pi > 0) programmi[pi - 1].esercizi.push(riga);
    else if (a >= programmi[pi].esercizi.length + 1 && pi < programmi.length - 1) programmi[pi + 1].esercizi.unshift(riga);
    else programmi[pi].esercizi.splice(Math.max(0, Math.min(a, programmi[pi].esercizi.length)), 0, riga);
    set({ programmi });
  };
  const spostaRigaSezione = (sezione, da, a) => {
    const righe = [...(dati[sezione] || [])];
    if (a < 0 || a >= righe.length) return;
    const [riga] = righe.splice(da, 1);
    righe.splice(a, 0, riga);
    set({ [sezione]: righe });
  };
  const toggleIntegratore = (nome, selezionato) => {
    const dose = (INTEGRATORI.find((x) => x.nome === nome) || {}).dose || '';
    const integrazione = (dati.integrazione || []).map((r) => {
      if (r.nome !== nome) return r;
      if (selezionato) return { ...r, selezionato: true, note: r.note || dose };
      return { ...r, selezionato: false, note: r.note === dose ? '' : r.note };
    });
    set({ integrazione });
  };

  const navigazioneTastieraRef = useRef(false);
  const frecceRiquadri = (ev) => {
    if (ev.key === 'Tab') { navigazioneTastieraRef.current = true; return; }
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(ev.key)) return;
    const campo = ev.target;
    if (!campo || !['INPUT', 'TEXTAREA'].includes(campo.tagName)) return;
    if (['date', 'time', 'checkbox', 'radio', 'file'].includes(campo.type)) return;
    const inizio = campo.selectionStart ?? 0;
    const fine = campo.selectionEnd ?? inizio;
    if (inizio !== fine) return;
    const valore = campo.value || '';
    const alLimite = ev.key === 'ArrowRight' ? fine >= valore.length
      : ev.key === 'ArrowLeft' ? inizio <= 0
      : ev.key === 'ArrowDown' ? !valore.slice(fine).includes('\n')
      : !valore.slice(0, inizio).includes('\n');
    if (!alLimite) return;
    const contenitore = ev.currentTarget;
    const r = campo.getBoundingClientRect();
    const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    const candidati = [...contenitore.querySelectorAll('input, textarea')]
      .filter((el) => el !== campo && !el.disabled && !el.readOnly && el.offsetParent !== null && !['date', 'time', 'checkbox', 'radio', 'file', 'hidden'].includes(el.type))
      .map((el) => ({ el, b: el.getBoundingClientRect() }))
      .filter(({ b }) => b.width > 0 && b.height > 0);
    let scelto = null; let punteggio = Infinity;
    for (const { el, b } of candidati) {
      const bx = b.left + b.width / 2; const by = b.top + b.height / 2;
      let primario; let secondario;
      if (ev.key === 'ArrowRight') { if (bx <= cx + 2) continue; primario = bx - cx; secondario = Math.abs(by - cy); }
      else if (ev.key === 'ArrowLeft') { if (bx >= cx - 2) continue; primario = cx - bx; secondario = Math.abs(by - cy); }
      else if (ev.key === 'ArrowDown') { if (by <= cy + 2) continue; primario = by - cy; secondario = Math.abs(bx - cx); }
      else { if (by >= cy - 2) continue; primario = cy - by; secondario = Math.abs(bx - cx); }
      const score = secondario * 4 + primario;
      if (score < punteggio) { punteggio = score; scelto = el; }
    }
    if (!scelto) return;
    ev.preventDefault();
    scelto.focus();
    try { scelto.select(); } catch { /* campo senza selezione testo */ }
  };

  return (
    <div className="scheda-editor" onKeyDown={frecceRiquadri} onFocus={(ev) => { if (navigazioneTastieraRef.current && ['INPUT', 'TEXTAREA'].includes(ev.target.tagName)) { navigazioneTastieraRef.current = false; try { ev.target.select(); } catch { /* campo senza selezione testo */ } } }}>
      {/* Solo la striscia di separazione bordeaux, niente intestazione */}
      <div aria-hidden="true" style={{ height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999, margin: '4px 0 14px' }} />

      <div className="griglia2 griglia-cliente-data-editor" style={{ marginBottom: 16 }}>
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {onEliminaProgrammazione && <TastoX onClick={onEliminaProgrammazione} aria-label="Elimina programmazione" title="Elimina programmazione" style={{ padding: 0 }} />}
            Cliente
          </label>
          <CampoMultiriga value={dati.clienteNome || ''} onChange={(e) => set({ clienteNome: e.target.value })} placeholder="•" />
        </div>
        <div>
          <label>Data scheda</label>
          <CampoDataSwipe value={dataValidaOvuota(dati.dataScheda)} onChange={(e) => set({ dataScheda: dataValidaOvuota(e.target.value) })} />
        </div>
      </div>

      {/* 1. Dati */}
      <section className="sezione">
        <h2>Dati</h2>
        <div className="corpo">
          <h3 className="sottotitolo-dati">ANAGRAFICA</h3>
          <div className="griglia-dati">
            <div className="campo-dati-editor campo-dati-intera-riga"><label>Data di nascita</label>
              <CampoDataSwipe value={dataValidaOvuota(dati.anagrafica?.dataNascita)} onChange={(e) => setSotto('anagrafica', { dataNascita: dataValidaOvuota(e.target.value) })} />
            </div>
            {campoNumeroDati({ etichetta: 'Età', valore: eta === '' ? '' : String(eta), unita: 'anni', automatica: true })}
            <div className="campo-dati-editor">
              <label id="etichetta-sesso-editor">Sesso</label>
              <div className="sesso-pallini-editor" role="radiogroup" aria-labelledby="etichetta-sesso-editor">
                {[{ valore: 'Uomo', lettera: 'M' }, { valore: 'Donna', lettera: 'F' }].map(({ valore, lettera }) => (
                  <button
                    key={valore}
                    type="button"
                    role="radio"
                    aria-checked={dati.sesso === valore}
                    aria-label={valore}
                    className={dati.sesso === valore ? 'sesso-pallino selezionato' : 'sesso-pallino'}
                    onClick={() => set({ sesso: valore })}
                  ><span className="pallino-sesso" aria-hidden="true" /><span>{lettera}</span></button>
                ))}
              </div>
            </div>
            {campoNumeroDati({ etichetta: 'Altezza', valore: dati.anagrafica?.altezza || '', unita: 'cm', onChange: (v) => setSotto('anagrafica', { altezza: v }) })}
            {campoNumeroDati({ etichetta: 'Peso', valore: dati.anagrafica?.peso || '', unita: 'kg', onChange: (v) => setSotto('anagrafica', { peso: v }) })}
          </div>

          <h3 className="sottotitolo-dati">PLICOMETRIA</h3>
          <div className="griglia-dati">
            {PLICHE.map((k) => (
              <div key={k} style={{ display: 'contents' }}>
                {campoNumeroDati({ etichetta: PLICHE_LABEL[k], valore: dati.pliche?.[k] || '', unita: 'mm', onChange: (v) => setSotto('pliche', { [k]: v }) })}
              </div>
            ))}
          </div>
          {jp ? (
            <RiquadroPlicometria jp={jp} bmi={bmi} />
          ) : (dati.sesso !== 'Uomo' && dati.sesso !== 'Donna' && eta !== '' && PLICHE.every((k) => String(dati.pliche?.[k] ?? '').trim() !== '') ? (
            <RiquadroPlicometriaSenzaSesso />
          ) : (
            <p className="etichetta">Il calcolo compare quando sono compilate le 7 pliche, l’età (dalla data di nascita) e il sesso M/F.</p>
          ))}

          <h3 className="sottotitolo-dati">CIRCONFERENZE</h3>
          <div className="griglia-dati">
            {CIRCONFERENZE.map((k) => (
              <div key={k} style={{ display: 'contents' }}>
                {campoNumeroDati({ etichetta: CIRCONFERENZE_LABEL[k], valore: dati.circonferenze?.[k] || '', unita: 'cm', onChange: (v) => setSotto('circonferenze', { [k]: v }) })}
              </div>
            ))}
          </div>

          <h3 className="sottotitolo-dati">BIA</h3>
          <div className="griglia-dati">
            {BIA_CAMPI.map((k) => (
              <div key={k} style={{ display: 'contents' }}>
                {k === 'lbm'
                  ? campoNumeroDati({ etichetta: BIA_LABEL[k], valore: massaMagraAutomatica == null ? '' : formattaNumero(massaMagraAutomatica, 1, 1), unita: BIA_UNITA[k], automatica: true })
                  : campoNumeroDati({ etichetta: BIA_LABEL[k], valore: dati.bia?.[k] || '', unita: BIA_UNITA[k], interaRiga: k === 'bmr', onChange: (v) => setSotto('bia', { [k]: v }) })}
              </div>
            ))}
          </div>
          <RigaMassaGrassaRange sesso={dati.sesso} />
        </div>
      </section>

      {/* 2. Kcal e macro */}
      <section className="sezione">
        <h2>Kcal e macronutrienti</h2>
        <div className="corpo">
          <table className="tabella tabella-macro-editor" style={{ tableLayout: 'fixed' }}>
            <thead><tr><th /><th>Kcal</th><th>Carboidrati</th><th>Proteine</th><th>Grassi</th><th /></tr></thead>
            <tbody>
              {(dati.kcal || []).map((r, i) => {
                const calc = kcalDaMacro(r.proteine, r.carboidrati, r.grassi);
                return (
                  <tr key={i}>
                    <td style={{ paddingLeft: 2, paddingRight: 2 }}><CampoMultiriga style={{ fontWeight: 700, color: '#4d0000', paddingLeft: 2, paddingRight: 2 }} value={r.nome || ''} onChange={(e) => aggiornaRiga('kcal', i, { nome: e.target.value })} placeholder="•" /></td>
                    <td><input style={{ fontWeight: 700 }} inputMode="decimal" value={calc || ''} readOnly placeholder="—" aria-label="Kcal calcolate dai macro" /></td>
                    <td><div className="campo-con-unita"><input inputMode="decimal" value={r.carboidrati || ''} onChange={(e) => aggiornaRiga('kcal', i, { carboidrati: e.target.value })} onBlur={() => pulisciAllUscita(r.carboidrati, (v) => aggiornaRiga('kcal', i, { carboidrati: v }))} placeholder="•" aria-label="carboidrati" /><span className="unita-fissa" aria-hidden="true">g</span></div></td>
                    <td><div className="campo-con-unita"><input inputMode="decimal" value={r.proteine || ''} onChange={(e) => aggiornaRiga('kcal', i, { proteine: e.target.value })} onBlur={() => pulisciAllUscita(r.proteine, (v) => aggiornaRiga('kcal', i, { proteine: v }))} placeholder="•" aria-label="proteine" /><span className="unita-fissa" aria-hidden="true">g</span></div></td>
                    <td><div className="campo-con-unita"><input inputMode="decimal" value={r.grassi || ''} onChange={(e) => aggiornaRiga('kcal', i, { grassi: e.target.value })} onBlur={() => pulisciAllUscita(r.grassi, (v) => aggiornaRiga('kcal', i, { grassi: v }))} placeholder="•" aria-label="grassi" /><span className="unita-fissa" aria-hidden="true">g</span></div></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{dati.kcal.length > 1 && (confermaEliminaRiga === `kcal-${i}` ? (
                      <ConfermaEliminaRiga onElimina={() => { setConfermaEliminaRiga(null); rimuoviRiga('kcal', i); }} onAnnulla={() => setConfermaEliminaRiga(null)} />
                    ) : (
                      <TastoX variante="compatta" onClick={() => setConfermaEliminaRiga(`kcal-${i}`)} aria-label="Elimina riga" />
                    ))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <TastoAggiungi style={{ marginTop: 8 }} onClick={() => aggiungiRiga('kcal', { nome: '', target: '', proteine: '', carboidrati: '', grassi: '' })}>+ Aggiungi riga</TastoAggiungi>
        </div>
      </section>

      {/* Note sotto i macro: compare al cliente solo se compilata */}
      <section className="sezione">
        <h2>Note</h2>
        <div className="corpo">
          <textarea className="note-macro-editor" value={dati.noteMacro || ''} onChange={(e) => set({ noteMacro: e.target.value })} placeholder="Scrivi qui le note sui macro…" rows={3} style={{ width: '100%' }} />
          <div className="no-stampa">
            <NoteGenerali compatta titolo="Feedback su macro e kcal" conFame recentiInAlto note={dati.feedbackMacro} settimana={settimanaAssolutaCorrente} senzaProssimoCheck={senzaProssimoCheck} onInvia={(testo, settimana) => set({ feedbackMacro: [...(dati.feedbackMacro || []), { settimana, testo, dataOra: new Date().toISOString() }] })} onElimina={(i) => set({ feedbackMacro: (dati.feedbackMacro || []).filter((_, j) => j !== i) })} />
          </div>
          <TendinaAndamentoPeso pesi={pesiCliente} />
        </div>
      </section>

      {/* 3. Integrazione */}
      <section className="sezione">
        <h2>Integrazione</h2>
        <div className="corpo">
          {INTEGRATORI.map((supp) => {
            const riga = (dati.integrazione || []).find((r) => r.nome === supp.nome) || { selezionato: false, note: '' };
            return (
              <div key={supp.nome} className="riga-integrazione-editor">
                <label className="integratore-editor">
                  <input type="checkbox" className="casella-integratore-editor" checked={!!riga.selezionato} onChange={(e) => toggleIntegratore(supp.nome, e.target.checked)} />
                  <span className="nome-integratore-editor">{supp.nome}</span>
                </label>
                {riga.selezionato && (
                  /* Dosaggio modificabile in riga assottigliata:
                     carattere ridotto, una riga visibile e swipe col
                     dito dentro il riquadro per il resto. Niente
                     doppione fisso sotto il nome dell'integratore. */
                  <textarea className="dosaggio-integrazione-editor" rows={1} value={riga.note || ''} onChange={(e) => set({ integrazione: (dati.integrazione || []).map((r) => (r.nome === supp.nome ? { ...r, note: e.target.value } : r)) })} placeholder="Quantità e modalità" aria-label={`Dosaggio ${supp.nome}`} />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Attivazione / Defaticamento */}
      <AttivazioneBlocco
        titolo="Attivazione / mobilità"
        sezione="attivazione"
        righe={dati.attivazione || []}
        aggiornaRiga={aggiornaRiga}
        aggiungiRiga={aggiungiRiga}
        rimuoviRiga={rimuoviRiga}
        spostaRigaSezione={spostaRigaSezione}
      />
      <AttivazioneBlocco
        titolo="Defaticamento"
        sezione="defaticamento"
        righe={dati.defaticamento || []}
        aggiornaRiga={aggiornaRiga}
        aggiungiRiga={aggiungiRiga}
        rimuoviRiga={rimuoviRiga}
        spostaRigaSezione={spostaRigaSezione}
      />

      {/* 6. Programmi */}
      <section className="sezione">
        <h2>Programma di allenamento</h2>
        <div className="corpo">
          {programmiCopiati && (
            <p className="etichetta" style={{ marginTop: 0 }}>Programma copiato: {(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')} ({(programmiCopiati.programmi || []).reduce((n, p) => n + (p.esercizi || []).length, 0)} esercizi) — a fondo pagina premi “Incolla” per metterlo in questa scheda. La copia resta su questo dispositivo.</p>
          )}
          {(dati.programmi || []).map((pr, pi) => {
            const settimanaVista = settimanaProgrammaSelezionata(settimane, pr, pi, numeroSettimane, settimanaCorrente);
            const settimanaAssoluta = settimanaAssolutaDaSelezionata(settimanaVista, calcolo);
            return (
            <div key={pi} style={{ marginBottom: 20 }}>
              {/* Separatore tra programmi h10: eccezione forte dichiarata, non il divisore h4. */}
              {pi > 0 && <div aria-hidden="true" style={{ height: 10, background: GRADIENTE_BORDEAUX, margin: '4px -11px 16px' }} />}
              <div className="riga-programma-settimana">
                <h3 className="titolo-programma" aria-label={`Programma ${pr.nome}`}><span data-popup-sul-posto style={{ position: 'relative' }}><button type="button" aria-label={`Inverti programma ${pr.nome}`} onClick={(e) => { setAncoraInverti(e.currentTarget); setPopUpInverti(popUpInverti === pi ? null : pi); }} className="titolo-programma-lettera" aria-expanded={popUpInverti === pi} style={{ background: popUpInverti === pi ? '#fff' : 'transparent', color: '#4d0000', border: 'none', borderRadius: 'var(--radius-tasto)', boxShadow: popUpInverti === pi ? 'inset 0 0 0 1px #4d0000' : 'none', padding: '0 8px', cursor: 'pointer' }}>{pr.nome}</button>{popUpInverti === pi && dati.programmi.length > 1 && (<PopupSulPosto contesto="coach" ancora={ancoraInverti} scarto={4} stile={{ ...STILE_MENU_SELEZIONE, display: 'flex', flexDirection: 'column', gap: 4 }}>{opzioniInverti.map((opzione, indice) => (<button key={opzione.valore} ref={tastieraInverti.registraOpzione(indice)} type="button" data-evidenziata={tastieraInverti.evidenziata === indice || undefined} onMouseEnter={() => tastieraInverti.setEvidenziata(indice)} onClick={() => invertiProgramma(opzione.valore)} style={{ width: 44, height: 32, minHeight: 32, padding: '0 8px', border: '1px solid #4d0000', borderRadius: 'var(--radius-tasto)', background: tastieraInverti.evidenziata === indice ? 'var(--gradiente-argento)' : '#fff', color: '#4d0000', boxShadow: tastieraInverti.evidenziata === indice ? 'inset 0 0 0 1px #4d0000' : 'none', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>{opzione.etichetta}</button>))}</PopupSulPosto>)}</span></h3>
                <SelezioneSettimana numeroSettimane={numeroSettimane} valore={settimanaVista} nomeProgramma={pr.nome} onChange={(settimana) => setSettimane(selezioniConSettimanaProgramma(settimane, pr, pi, settimana, numeroSettimane))} />
                {dati.programmi.length > 1 && (
                  <TastoX variante="compatta" aria-label={`Elimina programma ${pr.nome}`} onClick={() => setProgrammaDaEliminare(pi)} style={{ marginLeft: 'auto', marginBottom: 9 }} />
                )}
              </div>
              {/* Colonne a sinistra di REP CHIUSE fisse come prima: REP CHIUSE
                  allargata verso destra quanto basta per il nome intero e
                  Tecnica dinamica verso destra per leggere tutta la tecnica
                  selezionata. La tabella si allunga a destra (scroll). */}
              <div className="tabella-scroll"><table className="tabella tabella-editor-programma" style={{ tableLayout: 'fixed', minWidth: 571 + larghezzaTecnica(pr) }}>
                <colgroup><col style={{ width: 28 }} /><col style={{ width: 28 }} /><col style={{ width: 233 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 48 }} /><col style={{ width: 84 }} /><col style={{ width: larghezzaTecnica(pr) }} /><col style={{ width: 21 }} /></colgroup>
                <thead><tr><th /><th /><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Kg</th><th style={{ whiteSpace: 'nowrap' }}>REP CHIUSE</th><th>Tecnica</th><th /></tr></thead>
                <tbody>
                  {(pr.esercizi || []).map((e, ei) => (
                    <tr key={ei} style={trascinata && trascinata.pi === pi && trascinata.ei === ei ? { background: '#F2F2F2' } : undefined}>
                      <td style={{ width: 28, textAlign: 'center', touchAction: 'none', cursor: 'grab', color: '#4d0000', fontWeight: 800, userSelect: 'none' }}
                        onPointerDown={(ev) => { ev.preventDefault(); setTrascinata({ pi, ei, y: ev.clientY }); }}
                        onPointerMove={(ev) => { if (!trascinata || trascinata.pi !== pi) return; const dy = ev.clientY - trascinata.y; if (Math.abs(dy) > 36) { const nuovo = trascinata.ei + (dy > 0 ? 1 : -1); spostaRiga(pi, trascinata.ei, nuovo); const len = (dati.programmi[pi].esercizi || []).length; if (nuovo < 0 && pi > 0) setTrascinata({ pi: pi - 1, ei: (dati.programmi[pi - 1].esercizi || []).length, y: ev.clientY }); else if (nuovo >= len && pi < dati.programmi.length - 1) setTrascinata({ pi: pi + 1, ei: 0, y: ev.clientY }); else setTrascinata({ pi, ei: Math.max(0, Math.min(nuovo, len - 1)), y: ev.clientY }); } }}
                        onPointerUp={() => setTrascinata(null)} onPointerCancel={() => setTrascinata(null)} aria-label="Tieni premuto e sposta riga"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'block', margin: '0 auto' }}><circle cx="9" cy="6" r="1.8" /><circle cx="15" cy="6" r="1.8" /><circle cx="9" cy="12" r="1.8" /><circle cx="15" cy="12" r="1.8" /><circle cx="9" cy="18" r="1.8" /><circle cx="15" cy="18" r="1.8" /></svg></td>
                      <td style={{ width: 28, textAlign: 'center', verticalAlign: 'middle' }}>
                        <button
                          type="button"
                          aria-label={`Copia o incolla la riga ${e.nome || ''} senza nome`}
                          data-popup-sul-posto onClick={(ev) => apriPopUpPennello(pi, ei, ev)}
                          style={{
                            width: 26, height: 26, minWidth: 26, minHeight: 26, padding: 0,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            background: popUpPennello?.pi === pi && popUpPennello?.ei === ei ? '#fff' : 'transparent',
                            color: '#4d0000', borderRadius: 'var(--radius-tasto)',
                            border: 'none', boxShadow: popUpPennello?.pi === pi && popUpPennello?.ei === ei ? 'inset 0 0 0 1px #4d0000' : 'none', cursor: 'pointer',
                          }}
                        >
                          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="#4d0000" stroke="#4d0000" strokeWidth="1.4" strokeLinejoin="round" style={{ display: 'block' }}>
                            <path d="M17.2 2.6c.9.3 1.5 1.2 1.3 2.2-.3 1.7-1.7 3.2-3.6 3.9l-2.2-2.2c.7-1.9 2.2-3.3 3.9-3.8.2-.1.4-.1.6-.1z" />
                            <path d="M11.8 7.3l3 3-2.1 2.1-3-3z" />
                            <path d="M9.2 12.9l2 2-4.7 6.2c-.4.5-1.2.6-1.7.1-.5-.5-.4-1.3.1-1.7z" />
                          </svg>
                        </button>
                      </td>
                      <td><CampoMultiriga scorrevole style={{ fontWeight: 700 }} value={e.nome || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, { nome: maiuscolaIniziale(ev.target.value) })} placeholder="•" /></td>
                      <td><CampoMultiriga scorrevole value={e.set || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, { set: ev.target.value })} placeholder="•" /></td>
                      <td><CampoMultiriga scorrevole value={e.rep || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, { rep: ev.target.value })} placeholder="•" /></td>
                      <td><CampoMultiriga scorrevole value={e.rec || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, { rec: ev.target.value })} placeholder="•" /></td>
                      <td><CampoMultiriga scorrevole className="input-kg-rep" value={valoreCaricoSettimana(e, 'kg', settimanaAssoluta) || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, esercizioConCaricoSettimana(e, 'kg', ev.target.value, settimanaAssoluta))} placeholder={suggerimentoCaricoSettimana(e, 'kg', settimanaAssoluta) || SEGNO_CAMPO_DA_COMPILARE} /></td>
                      <td><CampoMultiriga scorrevole className="input-kg-rep" value={valoreCaricoSettimana(e, 'repChiuse', settimanaAssoluta) || ''} onChange={(ev) => aggiornaEsercizio(pi, ei, esercizioConCaricoSettimana(e, 'repChiuse', ev.target.value, settimanaAssoluta))} placeholder={suggerimentoCaricoSettimana(e, 'repChiuse', settimanaAssoluta) || SEGNO_CAMPO_DA_COMPILARE} ariaLabel={`Rep chiuse ${e.nome || ''}`} /></td>
                      <td>
                        <MenuSelezione contesto="coach" valore={nomeTecnica(e.tecnica)} opzioneVuota opzioni={TECNICHE.map((t) => ({ valore: t, etichetta: t }))} onScegli={(v) => aggiornaEsercizio(pi, ei, { tecnica: v })} ariaLabel="Tecnica" larghezzaMenu={240} stile={{ width: '100%' }} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{confermaEliminaRiga === `esercizio-${pi}-${ei}` ? (
                        <ConfermaEliminaRiga onElimina={() => { setConfermaEliminaRiga(null); set({ programmi: dati.programmi.map((p, k) => (k === pi ? { ...p, esercizi: p.esercizi.filter((_, j) => j !== ei) } : p)) }); }} onAnnulla={() => setConfermaEliminaRiga(null)} />
                      ) : (
                        <TastoX variante="compatta" aria-label="Elimina esercizio" onClick={() => setConfermaEliminaRiga(`esercizio-${pi}-${ei}`)} />
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
                <TastoAggiungi onClick={() => set({ programmi: dati.programmi.map((p, k) => (k === pi ? { ...p, esercizi: [...p.esercizi, { nome: '', set: '', rep: '', rec: '', kg: '', repChiuse: '', tecnica: '' }] } : p)) })}>+ Aggiungi esercizio</TastoAggiungi>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0 }}><NoteGenerali compatta titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali} settimana={settimanaAssoluta} senzaProssimoCheck={senzaProssimoCheck} onInvia={(testo, settimana) => { const nota = { settimana, testo, autore: 'coach' }; set({ programmi: dati.programmi.map((p, k) => (k === pi ? { ...p, noteGenerali: [...(p.noteGenerali || []), nota] } : p)) }); }} onElimina={(i) => set({ programmi: dati.programmi.map((p, k) => (k === pi ? { ...p, noteGenerali: (p.noteGenerali || []).filter((_, j) => j !== i) } : p)) })} /></div>
                {settimanaAssoluta === 1 && programmiPrecedentiPerTastoP(dati.programmi, pi, programmiPrecedenti).filter(({ programma }) => (programma.esercizi || []).length).map(({ lettera, programma: precedente }) => {
                  const vista = programmaPrecedenteUltimaSettimana(precedente);
                  const righe = Math.max(1, vista.esercizi.length);
                  const baseCarattere = righe <= 6 ? 12 : righe <= 8 ? 11 : righe <= 10 ? 10 : righe <= 13 ? 9 : 8;
                  const lunghezzaMax = Math.max(34, ...vista.esercizi.map((e) => String(e.nome || '').length + nomeTecnica(e.tecnica).length * 0.8));
                  const carattere = Math.max(6, Math.floor(baseCarattere * (34 / lunghezzaMax) * 10) / 10);
                  const cella = { padding: '1px 2px', borderBottom: '1px solid #D8D8D8', whiteSpace: 'nowrap', lineHeight: 1.05, verticalAlign: 'middle' };
                  const aperto = precedenteAperto?.pi === pi && precedenteAperto?.lettera === lettera;
                  const apri = (ev) => { ev.currentTarget.setPointerCapture?.(ev.pointerId); ev.currentTarget.dataset.xInizio = ev.clientX; const r = ev.currentTarget.getBoundingClientRect(); setPrecedenteAperto({ pi, lettera, alto: r.top, basso: window.innerHeight - r.top + 8 }); };
                  const scorri = (ev) => { const inizio = Number(ev.currentTarget.dataset.xInizio); if (!Number.isFinite(inizio)) return; const popup = document.getElementById(`popup-precedente-editor-${pi}-${lettera}`); if (popup) popup.scrollLeft = Math.max(0, inizio - ev.clientX); };
                  const chiudi = () => setPrecedenteAperto(null);
                  return (
                    <span key={lettera} style={{ display: 'contents' }}>
                      <button type="button" className="btn no-stampa" data-no-pull-refresh="1" aria-label={`Tieni premuto e scorri a sinistra per vedere il Programma ${lettera} precedente`}
                        style={{ flex: '0 0 auto', marginTop: 14, width: 38, height: 30, minWidth: 38, minHeight: 30, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 12, fontWeight: 800, lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(aperto ? { background: '#fff', color: '#4d0000', border: '2px solid #4d0000' } : { background: GRADIENTE_BORDEAUX, color: '#fff', border: '2px solid #4d0000' }) }}
                        onPointerDown={apri} onPointerMove={scorri} onPointerUp={chiudi} onPointerCancel={chiudi} onContextMenu={(ev) => ev.preventDefault()}
                      ><span aria-hidden="true">P</span><span aria-hidden="true" style={{ fontSize: 9 }}>{lettera}</span></button>
                      {aperto && (
                        <div id={`popup-precedente-editor-${pi}-${lettera}`} className="no-stampa" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: `${precedenteAperto.basso}px`, width: 'min(99dvw, 1100px)', maxHeight: `${Math.max(0, precedenteAperto.alto - 16)}px`, overflowX: 'auto', overflowY: 'hidden', zIndex: Z_POPUP_SUL_POSTO, pointerEvents: 'none', background: '#F2F2F2', color: '#000', border: '2px solid #4d0000', borderRadius: 14, boxShadow: '0 14px 40px rgba(0,0,0,.35)', boxSizing: 'border-box' }}>
                          <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 10, letterSpacing: '.04em', padding: '6px 10px 2px', lineHeight: 1.2, whiteSpace: 'nowrap' }}>ULTIMI KG E REP CHIUSE DELLA PROGRAMMAZIONE PRECEDENTE.</div>
                          <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse', tableLayout: 'auto', fontSize: carattere, whiteSpace: 'nowrap' }}>
                            <colgroup><col style={{ width: '27%' }} /><col style={{ width: '7%' }} /><col style={{ width: '8%' }} /><col style={{ width: '8%' }} /><col style={{ width: '10%' }} /><col style={{ width: '22%' }} /><col style={{ width: '18%' }} /></colgroup>
                            <thead><tr>{['Esercizio', 'Set', 'Rep', 'Rec', 'Kg', 'Rep chiuse', 'Tecnica'].map((h, i) => <th key={h} style={{ ...cella, textAlign: i === 0 ? 'left' : 'center', color: '#555' }}>{h}</th>)}</tr></thead>
                            <tbody>{vista.esercizi.map((e, ei) => (
                              <tr key={ei}><td style={{ ...cella, fontWeight: 700 }}>{e.nome || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.set || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.rep || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.rec || '—'}</td><td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.kg.precedente ? '#888' : '#000' }}>{e.kg.valore || '—'}</td><td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.repChiuse.precedente ? '#888' : '#000' }}>{e.repChiuse.valore || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{nomeTecnica(e.tecnica) || '—'}</td></tr>
                            ))}</tbody>
                          </table>
                          <div style={{ fontSize: Math.max(9, carattere - 1), color: '#555', padding: '5px 10px 7px', lineHeight: 1.25, overflowWrap: 'anywhere' }}>{(vista.noteGenerali || []).length > 0 && <> Note generali {lettera}: {vista.noteGenerali.map((n) => n.testo).filter(Boolean).join(' · ')}</>}</div>
                        </div>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
            );
          })}
          <TastoAggiungi onClick={() => {
            const prossimo = lettere[(dati.programmi || []).length] || `P${(dati.programmi || []).length + 1}`;
            set({ programmi: [...(dati.programmi || []), { nome: prossimo, esercizi: [] }] });
          }}>+ Aggiungi programma</TastoAggiungi>
        </div>
      </section>

      {popUpPennello && (
        <PopupSulPosto
          contesto="coach"
          ancora={popUpPennello.elemento}
          scarto={4}
          className="no-stampa"
          role="menu"
          aria-label="Copia o incolla riga esercizio"
          data-popup-sul-posto
          stile={{ ...STILE_MENU_SELEZIONE, width: 92, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 4 }}
        >
          <button ref={tastieraPennello.registraOpzione(0)} type="button" className="btn" data-evidenziata={tastieraPennello.evidenziata === 0 || undefined} onMouseEnter={() => tastieraPennello.setEvidenziata(0)} style={{ width: '100%', height: 32, minHeight: 32, fontSize: 12, padding: '0 8px', border: '1px solid #4d0000', borderRadius: 'var(--radius-tasto)', background: GRADIENTE_BORDEAUX, color: '#fff', boxShadow: tastieraPennello.evidenziata === 0 ? 'inset 0 0 0 1px #fff' : 'none', fontWeight: 700 }} onClick={copiaRigaPennello}>Copia</button>
          <button ref={tastieraPennello.registraOpzione(1)} type="button" className="btn btn-invertito-coach" data-evidenziata={tastieraPennello.evidenziata === 1 || undefined} onMouseEnter={() => tastieraPennello.setEvidenziata(1)} style={{ width: '100%', height: 32, minHeight: 32, fontSize: 12, padding: '0 8px', border: '1px solid #4d0000', borderRadius: 'var(--radius-tasto)', background: tastieraPennello.evidenziata === 1 ? 'var(--gradiente-argento)' : '#fff', color: '#4d0000', boxShadow: tastieraPennello.evidenziata === 1 ? 'inset 0 0 0 1px #4d0000' : 'none', fontWeight: 700 }} disabled={!rigaCopiata} onClick={incollaRigaPennello}>Incolla</button>
        </PopupSulPosto>
      )}

      {/* 7. Tecniche selezionate */}
      <section className="sezione">
        <h2>Tecniche di intensità</h2>
        <div className="corpo">
          {tecniche.length === 0 ? (
            <StatoVuoto>Nessuna tecnica selezionata negli esercizi.</StatoVuoto>
          ) : tecniche.map((t) => (
            <div key={t} className="testo-tecniche" style={{ marginBottom: 12 }}>
              <strong>{t}</strong>
              <div>{TECNICHE_SPIEGAZIONE[t] || ''}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Prossimo check */}
      <section className="sezione">
        <h2>Prossimo check</h2>
        <div className="corpo">
          <div className="griglia-prossimo-check-editor" style={confermaEliminaRiga === 'prossimo-check' ? { gridTemplateColumns: 'minmax(0, 138px) minmax(0, 138px) auto' } : undefined}>
            <div><label>Data prossimo check</label>
              <CampoDataSwipe value={dataValidaOvuota(dati.prossimoCheck?.data)} onChange={(e) => setSotto('prossimoCheck', { data: dataValidaOvuota(e.target.value) })} />
            </div>
            <div><label>Orario del check</label>
              {/* Orario già presente fuori lista solo se 00:00-23:59: 25:99 mai riproposto. */}
              <MenuSelezione contesto="coach" valore={dati.prossimoCheck?.ora || ''} opzioneVuota opzioni={[...(oraValida(dati.prossimoCheck?.ora) && !ORARI_MEZZORA.includes(dati.prossimoCheck.ora) ? [dati.prossimoCheck.ora] : []), ...ORARI_MEZZORA].map((ora) => ({ valore: ora, etichetta: ora }))} onScegli={(v) => setSotto('prossimoCheck', { ora: v })} ariaLabel="Orario del check" larghezzaMenu={92} stile={{ width: '100%', height: 30, minHeight: 30, fontSize: 12.5, padding: '3px 6px' }} />
            </div>
            {confermaEliminaRiga === 'prossimo-check' ? (
              <ConfermaEliminaRiga style={{ alignSelf: 'center' }} onElimina={() => { setConfermaEliminaRiga(null); set({ prossimoCheck: { data: '', ora: '' } }); }} onAnnulla={() => setConfermaEliminaRiga(null)} />
            ) : (
              <TastoX variante="compatta" aria-label="Elimina data e orario del prossimo check" title="Elimina data e orario" onClick={() => setConfermaEliminaRiga('prossimo-check')} style={{ alignSelf: 'end', height: 30, marginBottom: 0 }} />
            )}
          </div>
        </div>
      </section>
      {programmaDaEliminare !== null && (
        <ConfermaEliminaCentrale
          titolo={`Eliminare il programma ${dati.programmi[programmaDaEliminare]?.nome || ''}?`}
          sottotitolo="Esercizi e note del programma saranno eliminati definitivamente."
          onAnnulla={() => setProgrammaDaEliminare(null)}
          onSfondo={() => setProgrammaDaEliminare(null)}
          onConferma={() => {
            const pi = programmaDaEliminare;
            setProgrammaDaEliminare(null);
            set({ programmi: dati.programmi.filter((_, k) => k !== pi).map((p, k) => ({ ...p, nome: lettere[k] || `P${k + 1}` })) });
          }}
        />
      )}
    </div>
  );
}

// Colonna Tecnica dell'editor: si dilata verso destra quanto basta per
// leggere tutto il nome della tecnica d'intensità selezionata più lunga
// del programma; le altre colonne restano fisse. Senza tecnica
// selezionata resta la larghezza di prima.
function larghezzaTecnica(pr) {
  const piuLunga = (pr.esercizi || []).reduce((max, e) => Math.max(max, nomeTecnica(e.tecnica).length), 0);
  return Math.max(48, Math.ceil(piuLunga * 7.2) + 36);
}

function AttivazioneBlocco({ titolo, sezione, righe, aggiornaRiga, aggiungiRiga, rimuoviRiga, spostaRigaSezione }) {
  const [trascinata, setTrascinata] = useState(null);
  const [confermaEliminaRiga, setConfermaEliminaRiga] = useState(null);
  return (
    <section className="sezione">
      <h2>{titolo}</h2>
      <div className="corpo">
        <div className="tabella-scroll"><table className="tabella" style={{ tableLayout: 'fixed', minWidth: 520 }}>
          <colgroup><col style={{ width: 28 }} /><col style={{ width: '44%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '22%' }} /><col style={{ width: '4%' }} /></colgroup>
          <tbody>
            {righe.length === 0 && (
              <tr><th /><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Note</th><th /></tr>
            )}
            {righe.flatMap((r, i) => {
              const cambiaTipo = i === 0 || (r.tipo === 'cardio') !== (righe[i - 1].tipo === 'cardio');
              const colonne = colonneAttivazioneDefaticamento(r.tipo);
              return [
                ...(cambiaTipo ? [(
                  <tr key={`intestazione-${i}`}><th /><th>{colonne[0]}</th><th>{colonne[1]}</th><th>{r.tipo === 'cardio' ? <span style={STILE_INTESTAZIONE_INC_RES}>{colonne[2]}</span> : colonne[2]}</th><th>{colonne[3]}</th><th>Note</th><th /></tr>
                )] : []),
                (
              <tr key={i} style={trascinata && trascinata.i === i ? { background: '#F2F2F2' } : undefined}>
                <td style={{ width: 28, textAlign: 'center', touchAction: 'none', cursor: 'grab', color: '#4d0000', fontWeight: 800, userSelect: 'none' }}
                  onPointerDown={(ev) => { ev.preventDefault(); setTrascinata({ i, y: ev.clientY }); }}
                  onPointerMove={(ev) => { if (!trascinata) return; const dy = ev.clientY - trascinata.y; if (Math.abs(dy) > 36) { const nuovo = trascinata.i + (dy > 0 ? 1 : -1); if (nuovo >= 0 && nuovo < righe.length) { spostaRigaSezione(sezione, trascinata.i, nuovo); setTrascinata({ i: nuovo, y: ev.clientY }); } } }}
                  onPointerUp={() => setTrascinata(null)} onPointerCancel={() => setTrascinata(null)} aria-label="Tieni premuto e sposta riga"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'block', margin: '0 auto' }}><circle cx="9" cy="6" r="1.8" /><circle cx="15" cy="6" r="1.8" /><circle cx="9" cy="12" r="1.8" /><circle cx="15" cy="12" r="1.8" /><circle cx="9" cy="18" r="1.8" /><circle cx="15" cy="18" r="1.8" /></svg></td>
                <td>
                  {r.tipo === 'cardio' ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <MenuSelezione contesto="coach" valore={r.attrezzo || ''} opzioni={ATTREZZI_CARDIO.map((a) => ({ valore: a, etichetta: a }))} onScegli={(v) => aggiornaRiga(sezione, i, { attrezzo: v })} ariaLabel="Attrezzo cardio" larghezzaMenu={200} stile={{ fontWeight: 700 }} />
                    </div>
                  ) : (
                    <CampoMultiriga scorrevole style={{ fontWeight: 700 }} value={r.nome || ''} onChange={(e) => aggiornaRiga(sezione, i, { nome: e.target.value })} placeholder="•" />
                  )}
                </td>
                {r.tipo === 'cardio' ? (
                  <>
                    <td><MenuSelezione contesto="coach" valore={minutiCardio(r.tempo)} opzioneVuota etichettaVuota="MIN -" opzioni={TEMPI_CARDIO.filter(Boolean).map((v) => ({ valore: v, etichetta: v }))} onScegli={(v) => aggiornaRiga(sezione, i, { tempo: v })} ariaLabel="MIN" larghezzaMenu={120} stile={{ width: '100%' }} /></td>
                    <td><MenuSelezione contesto="coach" valore={valoreCardioSenzaPrefisso(r.penRes, 'P')} opzioneVuota etichettaVuota="INC/RES -" opzioni={PEN_RES.filter(Boolean).map((v) => ({ valore: v, etichetta: v }))} onScegli={(v) => aggiornaRiga(sezione, i, { penRes: v })} ariaLabel="INC/RES" larghezzaMenu={120} stile={{ width: '100%' }} /></td>
                    <td><MenuSelezione contesto="coach" valore={valoreCardioSenzaPrefisso(r.velocita, 'V')} opzioneVuota etichettaVuota="VEL -" opzioni={VELOCITA.filter(Boolean).map((v) => ({ valore: v, etichetta: v }))} onScegli={(v) => aggiornaRiga(sezione, i, { velocita: v })} ariaLabel="VEL" larghezzaMenu={120} stile={{ width: '100%' }} /></td>
                  </>
                ) : (
                  <>
                    <td style={{ minWidth: 64 }}><CampoMultiriga scorrevole value={r.set || ''} onChange={(e) => aggiornaRiga(sezione, i, { set: e.target.value })} placeholder="•" /></td>
                    <td style={{ minWidth: 64 }}><CampoMultiriga scorrevole value={r.rep || ''} onChange={(e) => aggiornaRiga(sezione, i, { rep: e.target.value })} placeholder="•" /></td>
                    <td style={{ minWidth: 64 }}><CampoMultiriga scorrevole value={r.rec || ''} onChange={(e) => aggiornaRiga(sezione, i, { rec: e.target.value })} placeholder="•" /></td>
                  </>
                )}
                {/* Nota modificabile direttamente nella colonna NOTE,
                    niente scritta nera non modificabile duplicata. Una
                    riga sola: e la nota ad adattarsi allo spessore del
                    resto della riga, mai il contrario; il resto del
                    testo si vede con lo swipe dentro il riquadro. */}
                <td><textarea className="nota-attivazione-editor" rows={1} value={r.nota || ''} onChange={(e) => aggiornaRiga(sezione, i, { nota: e.target.value, notaAperta: true })} placeholder="Nota" aria-label="Nota" /></td>
                <td style={{ whiteSpace: 'nowrap' }}>{confermaEliminaRiga === i ? (
                  <ConfermaEliminaRiga onElimina={() => { setConfermaEliminaRiga(null); rimuoviRiga(sezione, i); }} onAnnulla={() => setConfermaEliminaRiga(null)} />
                ) : (
                  <TastoX variante="compatta" aria-label="Elimina riga" onClick={() => setConfermaEliminaRiga(i)} />
                )}</td>
              </tr>
                ),
              ];
            })}
          </tbody>
        </table></div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <TastoAggiungi onClick={() => aggiungiRiga(sezione, { tipo: 'esercizio', nome: '', set: '', rep: '', rec: '', nota: '', notaAperta: false })}>+ Aggiungi riga</TastoAggiungi>
          <TastoAggiungi onClick={() => aggiungiRiga(sezione, { tipo: 'cardio', attrezzo: 'Tapis roulant', tempo: '', penRes: '', velocita: '', nota: '', notaAperta: false })}>+ Aggiungi cardio</TastoAggiungi>
        </div>
      </div>
    </section>
  );
}
