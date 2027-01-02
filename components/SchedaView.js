'use client';

import {
  TECNICHE_SPIEGAZIONE,
  calcoloSettimane, suggerimentoCaricoSettimana, programmaPrecedenteUltimaSettimana, kcalDaMacro, maiuscolaIniziale, tecnicheSelezionate, nomeTecnica, formattaData,
  settimanaAssolutaDaSelezionata, settimanaProgrammaSelezionata, selezioniConSettimanaProgramma, valoreCaricoSettimana,
  colonneAttivazioneDefaticamento, valoreCardioSenzaPrefisso, minutiCardio, STILE_INTESTAZIONE_INC_RES,
} from '../lib/scheda';
import DatiSchedaCliente, { datiClienteVuoti } from './DatiScheda';
import { oraValidaOvuota } from '../lib/date-orari';
import { SEGNO_CAMPO_DA_COMPILARE, SEGNO_ORA_MANCANTE, formattaValoreOMancante, primoValorePresente } from '../lib/numeri-non-negativi';
import CampoMultiriga from './CampoMultiriga';
import NoteGenerali from './NoteGenerali';
import SelezioneSettimana from './SelezioneSettimana';
import TestoScorrevole from './TestoScorrevole';
import StatoVuoto from './StatoVuoto';
import { useState } from 'react';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { Z_POPUP_SUL_POSTO } from '../lib/popup-sul-posto';
import { programmiPrecedentiPerTastoP } from '../lib/programma-precedente';
import { TELEFONO_COACH, INSTAGRAM_COACH } from '../lib/contatti';

// Vista in sola lettura della scheda (cliente).
// Le parti vuote non compaiono (regola Fase 0, punto 6).
// Con le prop opzionali onKgChange(pi, ei, nuovoKg) e onRepChiuseChange(pi, ei, nuoveRep)
// le colonne Kg e Rep chiuse della sezione 6 diventano input modificabili;
// tutto il resto resta in sola lettura.
// Gli input Kg e Rep chiuse NON hanno inputMode="decimal": la tastiera
// numerica non ha il trattino, e serve poter scrivere anche 140-120 o 10-8.
// Con la prop opzionale sezioni (es. [1] o [2, 3]) mostra solo quelle
// sezioni, con la stessa grafica; senza, mostra la scheda intera.
export default function SchedaView({ dati, programmiPrecedenti, datiPrecedenti, onKgChange, onRepChiuseChange, onNotaChange, onEliminaNota, onFeedbackMacro, onEliminaFeedbackMacro, sezioni, senzaIntestazione, visualizzazioneCliente = false, settimaneSelezionate, onSettimaneSelezionateChange }) {
  const [settimaneInterne, setSettimaneInterne] = useState({});
  // Selezione settimane per lettera programma, limitata alle
  // settimane esistenti; dall'editor coach arriva dall'esterno
  // così editor, ANTEPRIMA CLIENTE e PDF mostrano la stessa.
  const settimane = settimaneSelezionate ?? settimaneInterne;
  const setSettimane = onSettimaneSelezionateChange || setSettimaneInterne;
  const [precedenteAperto, setPrecedenteAperto] = useState(null);
  const [undoAperto, setUndoAperto] = useState(null);
  const calcolo = calcoloSettimane(dati.dataScheda, dati.prossimoCheck?.data);
  const { numeroSettimane, settimanaCorrente, settimanaAssolutaCorrente, senzaProssimoCheck } = calcolo;
  const mostra = (n) => !sezioni || sezioni.includes(n);
  const tecniche = tecnicheSelezionate(dati);
  const integrazione = (dati.integrazione || []).filter((r) => r.selezionato);

  const righeAttive = (righe) => (righe || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );

  const tastoUndo = (lettera, tipo, titolo, contenuto) => {
    if (!datiPrecedenti) return null;
    const aperto = undoAperto?.tipo === tipo;
    return (
      <div className="no-stampa" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
        <button type="button" className="btn" data-no-pull-refresh="1" aria-expanded={aperto} aria-label={`Tieni premuto per vedere ${titolo.toLowerCase()}`}
          style={{ width: 34, height: 27, minWidth: 34, minHeight: 27, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontSize: 12, fontWeight: 800, lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(aperto ? { background: '#fff', color: '#4d0000', border: '2px solid #4d0000' } : { background: GRADIENTE_BORDEAUX, color: '#fff', border: '2px solid #4d0000' }) }}
          onPointerDown={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setUndoAperto({ tipo, alto: r.top, documento: r.top + window.scrollY }); }}
          onPointerUp={() => setUndoAperto(null)} onPointerLeave={() => setUndoAperto(null)} onPointerCancel={() => setUndoAperto(null)}
          onContextMenu={(ev) => ev.preventDefault()}
        ><span aria-hidden="true">{lettera}</span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'block', filter: 'drop-shadow(1px 1px 0 rgba(0,0,0,.45)) drop-shadow(-.5px -.5px 0 rgba(255,255,255,.35))' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
        {aperto && (
          <div className="no-stampa" style={{ position: 'absolute', left: '50%', transform: 'translate(-50%, -100%)', top: `${undoAperto.documento - 8}px`, width: 'min(96vw, 720px)', maxHeight: `calc(${undoAperto.alto}px - 16px)`, overflowY: 'auto', zIndex: Z_POPUP_SUL_POSTO, pointerEvents: 'none', background: 'var(--grigio-fondo-tenue)', color: '#000', border: '2px solid #4d0000', borderRadius: 14, boxShadow: '0 14px 40px rgba(0,0,0,.35)', boxSizing: 'border-box', padding: '8px 12px 10px' }}>
            <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 10, letterSpacing: '.04em', lineHeight: 1.2, marginBottom: 6 }}>{titolo}</div>
            {contenuto}
          </div>
        )}
      </div>
    );
  };
  const contenutoDatiPrecedenti = () => {
    const d = datiPrecedenti || {};
    if (datiClienteVuoti(d)) return <StatoVuoto>Nessun dato nella programmazione precedente.</StatoVuoto>;
    return <DatiSchedaCliente dati={d} conRange={false} dataRiferimentoEta={d.dataScheda} />;
  };
  const contenutoMacroPrecedenti = () => {
    const d = datiPrecedenti || {};
    const schemi = (d.kcal || []).filter((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi);
    const integratori = (d.integrazione || []).filter((r) => r.selezionato);
    if (!schemi.length && !d.noteMacro?.trim() && !integratori.length) return <StatoVuoto>Nessun dato nella programmazione precedente.</StatoVuoto>;
    return (
      <>
        {schemi.map((r, i) => (
          <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}>
            <strong style={{ color: '#4d0000' }}>{schemi.length === 1 ? '•' : (r.nome || '•').toUpperCase()}</strong>{' '}
            <strong>K</strong>{formattaValoreOMancante(primoValorePresente(kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || null, r.target, [r.carboidrati, r.proteine, r.grassi].some((v) => v !== null && v !== undefined && String(v).trim() !== '') ? 0 : null))}{' '}
            <strong>C</strong>{formattaValoreOMancante(r.carboidrati)} <strong>P</strong>{formattaValoreOMancante(r.proteine)} <strong>G</strong>{formattaValoreOMancante(r.grassi)}
          </div>
        ))}
        {d.noteMacro?.trim() && (
          <div style={{ fontSize: 13, lineHeight: 1.45, marginTop: 6 }}>
            <strong>Note</strong>
            <div style={{ whiteSpace: 'pre-wrap' }}>{d.noteMacro.trim()}</div>
          </div>
        )}
        {integratori.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 11, letterSpacing: '.04em', lineHeight: 1.3, marginBottom: 3 }}>INTEGRAZIONE</div>
            {integratori.map((r, i) => (
              <div key={i} style={{ fontSize: 13, lineHeight: 1.45 }}><strong>{r.nome}</strong>{r.note ? ` — ${r.note}` : ''}</div>
            ))}
          </div>
        )}
      </>
    );
  };

  const macroConGrammi = (valore) => {
    const testo = formattaValoreOMancante(valore);
    return testo === '—' ? testo : <span className="valore-con-unita"><span>{testo}</span><span className="unita-fissa">g</span></span>;
  };

  return (
    <div>
      {!senzaIntestazione && (
      <div className="scheda-intestazione">
        <div className="riga">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
          <div>
            <div className="scheda-titolo">PROGRAMMAZIONE</div>
            <div className="etichetta">Dott. Vincenzo Cecora — Dottore in Scienze Motorie, Personal Trainer F.I.PE. CONI · Tel. {TELEFONO_COACH} · Instagram {INSTAGRAM_COACH}</div>
          </div>
        </div>
        <p><strong>Cliente:</strong> {dati.clienteNome || '—'} · <strong>Data scheda:</strong> {formattaData(dati.dataScheda) || '—'}</p>
      </div>
      )}

      {mostra(1) && (
      <section className="sezione">
        <h2>Dati</h2>
        <div className="corpo">
          <DatiSchedaCliente dati={dati} visualizzazioneCliente={visualizzazioneCliente} />
          {tastoUndo('D', 'dati', 'DATI DELLA PROGRAMMAZIONE PRECEDENTE.', contenutoDatiPrecedenti())}
        </div>
      </section>
      )}

      {mostra(2) && (dati.kcal || []).some((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi) && (
        <section className="sezione">
          <h2>Kcal e macronutrienti</h2>
          <div className="corpo">
            <table className="tabella" style={{ tableLayout: 'fixed' }}>
              <colgroup><col style={{ width: '10%' }} /><col style={{ width: '16%' }} /><col style={{ width: '24.6%' }} /><col style={{ width: '24.6%' }} /><col style={{ width: '24.8%' }} /></colgroup>
              <thead><tr><th /><th>Kcal</th><th>Carboidrati</th><th>Proteine</th><th>Grassi</th></tr></thead>
              <tbody>
                {(dati.kcal || []).filter((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi).map((r, i) => (
                  <tr key={i}><td style={{ paddingLeft: 2, paddingRight: 2 }}><strong style={{ color: '#4d0000', whiteSpace: 'pre-wrap' }}>{r.nome || '—'}</strong></td><td><strong>{formattaValoreOMancante(primoValorePresente(kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || null, r.target, [r.carboidrati, r.proteine, r.grassi].some((v) => v !== null && v !== undefined && String(v).trim() !== '') ? 0 : null))}</strong></td><td>{macroConGrammi(r.carboidrati)}</td><td>{macroConGrammi(r.proteine)}</td><td>{macroConGrammi(r.grassi)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {mostra(2) && dati.noteMacro && dati.noteMacro.trim() && (
        <section className="sezione">
          <h2>Note</h2>
          <div className="corpo">
            <div style={{ fontSize: 12.5, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{dati.noteMacro}</div>
          </div>
        </section>
      )}

      {mostra(3) && integrazione.length > 0 && (
        <section className="sezione">
          <h2>Integrazione</h2>
          <div className="corpo">
            {integrazione.map((r) => (
              <div key={r.nome} style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}><strong>{r.nome}</strong>{r.note ? ` — ${r.note}` : ''}</div>
            ))}
          </div>
        </section>
      )}

      {mostra(2) && (
        <div className="no-stampa">
          <NoteGenerali titolo="Feedback su macro e kcal" conFame note={dati.feedbackMacro} settimana={settimanaAssolutaCorrente} senzaProssimoCheck={senzaProssimoCheck} onInvia={onFeedbackMacro} onElimina={onEliminaFeedbackMacro} />
        </div>
      )}
      {mostra(2) && tastoUndo('M', 'macro', 'MACRO & INTEGRAZIONE DELLA PROGRAMMAZIONE PRECEDENTE.', contenutoMacroPrecedenti())}

      {[
        [4, 'Attivazione / mobilità', righeAttive(dati.attivazione)],
        [5, 'Defaticamento', righeAttive(dati.defaticamento)],
      ].map(([n, titolo, righe]) => mostra(n) && righe.length > 0 && (
        <section className="sezione" key={titolo}>
          <h2>{titolo}</h2>
          <div className="corpo">
            <div className="tabella-scroll"><table className="tabella centrata-verticale" style={{ tableLayout: 'fixed' }}>
              <colgroup><col style={{ width: '32%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '38%' }} /></colgroup>
              <tbody>
                {righe.flatMap((r, i) => {
                  const cambiaTipo = i === 0 || (r.tipo === 'cardio') !== (righe[i - 1].tipo === 'cardio');
                  const colonne = colonneAttivazioneDefaticamento(r.tipo);
                  return [
                    ...(cambiaTipo ? [(
                      <tr key={`intestazione-${i}`}><th>{colonne[0]}</th><th>{colonne[1]}</th><th>{r.tipo === 'cardio' ? <span style={STILE_INTESTAZIONE_INC_RES}>{colonne[2]}</span> : colonne[2]}</th><th>{colonne[3]}</th><th>Note</th></tr>
                    )] : []),
                    (
                      <tr key={i}>
                        <td><TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{r.tipo === 'cardio' ? (r.attrezzo || '—') : r.nome}</TestoScorrevole></td>
                        <td><TestoScorrevole className="tecnica-scorrevole">{r.tipo === 'cardio' ? (minutiCardio(r.tempo) || '—') : r.set || '—'}</TestoScorrevole></td>
                        <td><TestoScorrevole className="tecnica-scorrevole">{r.tipo === 'cardio' ? (valoreCardioSenzaPrefisso(r.penRes, 'P') || '—') : r.rep || '—'}</TestoScorrevole></td>
                        <td><TestoScorrevole className="tecnica-scorrevole">{r.tipo === 'cardio' ? (valoreCardioSenzaPrefisso(r.velocita, 'V') || '—') : r.rec || '—'}</TestoScorrevole></td>
                        <td><TestoScorrevole className="tecnica-scorrevole">{r.nota || ''}</TestoScorrevole></td>
                      </tr>
                    ),
                  ];
                })}
              </tbody>
            </table></div>
          </div>
        </section>
      ))}

      {mostra(6) && (dati.programmi || []).some((pr) => (pr.esercizi || []).length > 0) && (
        <section className="sezione">
          <h2>Programma di allenamento</h2>
          <div className="corpo">
            {(dati.programmi || []).map((pr, pi) => {
              if ((pr.esercizi || []).length === 0) return null;
              const primoVisibile = (dati.programmi || []).findIndex((x) => (x.esercizi || []).length > 0);
              const settimanaVista = settimanaProgrammaSelezionata(settimane, pr, pi, numeroSettimane, settimanaCorrente);
              const settimanaAssoluta = settimanaAssolutaDaSelezionata(settimanaVista, calcolo);
              // Colonna Tecnica allungata in base ai caratteri: testo sempre completo.
              const tecnicaPx = Math.max(64, ...pr.esercizi.map((e) => Math.ceil(((nomeTecnica(e.tecnica) || '—').length) * 7.6) + 18));
              return (
              <div key={pi} style={{ marginBottom: 16 }}>
                {pi > primoVisibile && <div aria-hidden="true" className="separatore-programmi" />}
                <div className="riga-programma-settimana">
                  <h3 className="titolo-programma" aria-label={`Programma ${pr.nome}`}><span className="titolo-programma-lettera">{pr.nome}</span></h3>
                  <SelezioneSettimana numeroSettimane={numeroSettimane} valore={settimanaVista} nomeProgramma={pr.nome} onChange={(settimana) => setSettimane(selezioniConSettimanaProgramma(settimane, pr, pi, settimana, numeroSettimane))} />
                </div>
                <div className="tabella-scroll"><table className="tabella centrata-verticale" style={{ tableLayout: 'fixed', minWidth: 403 + tecnicaPx }}>
                  <colgroup><col style={{ width: 141 }} /><col style={{ width: 44 }} /><col style={{ width: 44 }} /><col style={{ width: 44 }} /><col style={{ width: 53 }} /><col style={{ width: 78 }} /><col style={{ width: tecnicaPx }} /></colgroup>
                  <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Kg</th><th>Rep chiuse</th><th>Tecnica</th></tr></thead>
                  <tbody>
                    {pr.esercizi.map((e, i) => (
                      <tr key={i}><td><TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{maiuscolaIniziale(e.nome)}</TestoScorrevole></td><td><TestoScorrevole className="tecnica-scorrevole">{e.set || '—'}</TestoScorrevole></td><td><TestoScorrevole className="tecnica-scorrevole">{e.rep || '—'}</TestoScorrevole></td><td><TestoScorrevole className="tecnica-scorrevole">{e.rec || '—'}</TestoScorrevole></td><td>{onKgChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={valoreCaricoSettimana(e, 'kg', settimanaAssoluta) || ''} onChange={(ev) => onKgChange(pi, i, ev.target.value, settimanaAssoluta)} placeholder={suggerimentoCaricoSettimana(e, 'kg', settimanaAssoluta) || SEGNO_CAMPO_DA_COMPILARE} ariaLabel={`Kg ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{valoreCaricoSettimana(e, 'kg', settimanaAssoluta) || '—'}</span>)}</td><td>{onRepChiuseChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={valoreCaricoSettimana(e, 'repChiuse', settimanaAssoluta) || ''} onChange={(ev) => onRepChiuseChange(pi, i, ev.target.value, settimanaAssoluta)} placeholder={suggerimentoCaricoSettimana(e, 'repChiuse', settimanaAssoluta) || SEGNO_CAMPO_DA_COMPILARE} ariaLabel={`Rep chiuse ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{valoreCaricoSettimana(e, 'repChiuse', settimanaAssoluta) || '—'}</span>)}</td><td><span className="tecnica-scorrevole">{nomeTecnica(e.tecnica) || '—'}</span></td></tr>
                    ))}
                  </tbody>
                </table></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <NoteGenerali titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali} settimana={settimanaAssoluta} senzaProssimoCheck={senzaProssimoCheck} onInvia={onNotaChange ? (testo, settimana) => onNotaChange(pi, testo, settimana) : undefined} onElimina={onEliminaNota ? (i) => onEliminaNota(pi, i) : undefined} />
                  </div>
                  {settimanaAssoluta === 1 && programmiPrecedentiPerTastoP(dati.programmi, pi, programmiPrecedenti).filter(({ programma }) => (programma.esercizi || []).length).map(({ lettera, programma: precedente }) => {
                    const vista = programmaPrecedenteUltimaSettimana(precedente);
                    const righe = Math.max(1, vista.esercizi.length);
                    const baseCarattere = righe <= 6 ? 12 : righe <= 8 ? 11 : righe <= 10 ? 10 : righe <= 13 ? 9 : 8;
                    const lunghezzaMax = Math.max(34, ...vista.esercizi.map((e) => String(e.nome || '').length + nomeTecnica(e.tecnica).length * 0.8));
                    const carattere = Math.max(6, Math.floor(baseCarattere * (34 / lunghezzaMax) * 10) / 10);
                    const cella = { padding: '1px 2px', borderBottom: '1px solid var(--bordo)', whiteSpace: 'nowrap', lineHeight: 1.05, verticalAlign: 'middle' };
                    const aperto = precedenteAperto?.pi === pi && precedenteAperto?.lettera === lettera;
                    const apri = (ev) => { ev.currentTarget.setPointerCapture?.(ev.pointerId); ev.currentTarget.dataset.xInizio = ev.clientX; const r = ev.currentTarget.getBoundingClientRect(); setPrecedenteAperto({ pi, lettera, alto: r.top, basso: window.innerHeight - r.top + 8 }); };
                    const scorri = (ev) => { const inizio = Number(ev.currentTarget.dataset.xInizio); if (!Number.isFinite(inizio)) return; const popup = document.getElementById(`popup-precedente-cliente-${pi}-${lettera}`); if (popup) popup.scrollLeft = Math.max(0, inizio - ev.clientX); };
                    const chiudi = () => setPrecedenteAperto(null);
                    return (
                      <span key={lettera} style={{ display: 'contents' }}>
                        <button type="button" className="btn no-stampa" data-no-pull-refresh="1" aria-expanded={aperto} aria-label={`Tieni premuto e scorri a sinistra per vedere il Programma ${lettera} precedente`}
                          style={{ flex: '0 0 auto', marginTop: 14, width: 38, height: 27, minWidth: 38, minHeight: 27, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 12, fontWeight: 800, lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(aperto ? { background: '#fff', color: '#4d0000', border: '2px solid #4d0000' } : { background: GRADIENTE_BORDEAUX, color: '#fff', border: '2px solid #4d0000' }) }}
                          onPointerDown={apri} onPointerMove={scorri} onPointerUp={chiudi} onPointerCancel={chiudi} onContextMenu={(ev) => ev.preventDefault()}
                        ><span aria-hidden="true">P</span><span aria-hidden="true" style={{ fontSize: 9 }}>{lettera}</span></button>
                        {aperto && (
                          <div id={`popup-precedente-cliente-${pi}-${lettera}`} className="no-stampa" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: `${precedenteAperto.basso}px`, width: 'min(99dvw, 1100px)', maxHeight: `${Math.max(0, precedenteAperto.alto - 16)}px`, overflowX: 'auto', overflowY: 'hidden', zIndex: Z_POPUP_SUL_POSTO, pointerEvents: 'none', background: 'var(--grigio-fondo-tenue)', color: '#000', border: '2px solid #4d0000', borderRadius: 14, boxShadow: '0 14px 40px rgba(0,0,0,.35)', boxSizing: 'border-box' }}>
                            <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 10, letterSpacing: '.04em', padding: '6px 10px 2px', lineHeight: 1.2, whiteSpace: 'nowrap' }}>ULTIMI KG E REP CHIUSE DELLA PROGRAMMAZIONE PRECEDENTE.</div>
                            <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse', tableLayout: 'auto', fontSize: carattere, whiteSpace: 'nowrap' }}>
                              <thead><tr>{['Esercizio', 'Set', 'Rep', 'Rec', 'Kg', 'Rep chiuse', 'Tecnica'].map((h, i) => <th key={h} style={{ ...cella, textAlign: i === 0 ? 'left' : 'center', color: 'var(--grigio-testo-secondario)' }}>{h}</th>)}</tr></thead>
                              <tbody>{vista.esercizi.map((e, ei) => (
                                <tr key={ei}><td style={{ ...cella, fontWeight: 700 }}>{e.nome || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.set || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.rep || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{e.rec || '—'}</td><td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.kg.precedente ? 'var(--grigio-attenuato)' : '#000' }}>{e.kg.valore || '—'}</td><td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.repChiuse.precedente ? 'var(--grigio-attenuato)' : '#000' }}>{e.repChiuse.valore || '—'}</td><td style={{ ...cella, textAlign: 'center' }}>{nomeTecnica(e.tecnica) || '—'}</td></tr>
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
          </div>
        </section>
      )}

      {mostra(7) && tecniche.length > 0 && (
        <section className="sezione">
          <h2>Tecniche di intensità</h2>
          <div className="corpo">
            {tecniche.map((t) => (
              <div key={t} className="testo-tecniche" style={{ marginBottom: 12 }}><strong>{t}</strong><div>{TECNICHE_SPIEGAZIONE[t] || ''}</div></div>
            ))}
          </div>
        </section>
      )}

      {mostra(8) && (dati.prossimoCheck?.data || dati.prossimoCheck?.ora) && (
        <section className="sezione">
          <h2>Prossimo check</h2>
          <div className="corpo">
            <p><strong>Data:</strong> {formattaData(dati.prossimoCheck?.data) || '—'} · <strong>Ora:</strong> {oraValidaOvuota(dati.prossimoCheck?.ora) || SEGNO_ORA_MANCANTE}</p>
          </div>
        </section>
      )}
    </div>
  );
}
