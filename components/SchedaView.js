'use client';

import {
  BIA_CAMPI, BIA_LABEL, CIRCONFERENZE, CIRCONFERENZE_LABEL,
  PLICHE, PLICHE_LABEL, TECNICHE_SPIEGAZIONE,
  calcolaEta, calcoloSettimane, suggerimentoCaricoSettimana, programmaPrecedenteUltimaSettimana, jacksonPollock, kcalDaMacro, maiuscolaIniziale, tecnicheSelezionate, formattaData,
} from '../lib/scheda';
import { oraValidaOvuota } from '../lib/date-orari';
import CampoMultiriga from './CampoMultiriga';
import NoteGenerali from './NoteGenerali';
import SelezioneSettimana from './SelezioneSettimana';
import TestoScorrevole from './TestoScorrevole';
import { useState } from 'react';

// Vista in sola lettura della scheda (cliente) + stampa PDF via window.print().
// Le parti vuote non compaiono (regola Fase 0, punto 6).
// Con le prop opzionali onKgChange(pi, ei, nuovoKg) e onRepChiuseChange(pi, ei, nuoveRep)
// le colonne Kg e Rep chiuse della sezione 6 diventano input modificabili;
// tutto il resto resta in sola lettura.
// Gli input Kg e Rep chiuse NON hanno inputMode="decimal": la tastiera
// numerica non ha il trattino, e serve poter scrivere anche 140-120 o 10-8.
// Con la prop opzionale sezioni (es. [1] o [2, 3]) mostra solo quelle
// sezioni, con la stessa grafica; senza, mostra la scheda intera.
export default function SchedaView({ dati, programmiPrecedenti, datiPrecedenti, onKgChange, onRepChiuseChange, onNotaChange, onEliminaNota, onFeedbackMacro, onEliminaFeedbackMacro, sezioni, senzaIntestazione }) {
  const [settimane, setSettimane] = useState({});
  const [precedenteAperto, setPrecedenteAperto] = useState(null);
  const [undoAperto, setUndoAperto] = useState(null);
  const { numeroSettimane, settimanaCorrente } = calcoloSettimane(dati.dataScheda, dati.prossimoCheck?.data);
  const mostra = (n) => !sezioni || sezioni.includes(n);
  const eta = calcolaEta(dati.anagrafica?.dataNascita);
  const jp = jacksonPollock(dati.pliche || {}, dati.sesso, eta, dati.anagrafica?.peso);
  const tecniche = tecnicheSelezionate(dati);
  const integrazione = (dati.integrazione || []).filter((r) => r.selezionato);

  const campo = (label, valore, unita, stile) =>
    valore !== '' && valore != null ? (
      <div style={stile}><span className="etichetta">{label}: </span><strong style={{ whiteSpace: 'nowrap' }}>{valore}{unita ? ` ${unita}` : ''}</strong></div>
    ) : null;

  const righeAttive = (righe) => (righe || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );

  const tastoUndo = (lettera, tipo, titolo, contenuto) => {
    if (!datiPrecedenti) return null;
    const aperto = undoAperto?.tipo === tipo;
    return (
      <div className="no-stampa" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
        <button type="button" className="btn" data-no-pull-refresh="1" aria-label={`Tieni premuto per vedere ${titolo.toLowerCase()}`}
          style={{ width: 34, height: 27, minWidth: 34, minHeight: 27, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontSize: 12, fontWeight: 800, lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(aperto ? { background: '#fff', color: '#4d0000', border: '2px solid #4d0000' } : { background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', color: '#fff', border: '2px solid #4d0000' }) }}
          onPointerDown={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setUndoAperto({ tipo, alto: r.top, documento: r.top + window.scrollY }); }}
          onPointerUp={() => setUndoAperto(null)} onPointerLeave={() => setUndoAperto(null)} onPointerCancel={() => setUndoAperto(null)}
          onContextMenu={(ev) => ev.preventDefault()}
        ><span aria-hidden="true">{lettera}</span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'block', filter: 'drop-shadow(1px 1px 0 rgba(0,0,0,.45)) drop-shadow(-.5px -.5px 0 rgba(255,255,255,.35))' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
        {aperto && (
          <div className="no-stampa" style={{ position: 'absolute', left: '50%', transform: 'translate(-50%, -100%)', top: `${undoAperto.documento - 8}px`, width: 'min(96vw, 720px)', maxHeight: `calc(${undoAperto.alto}px - 16px)`, overflowY: 'auto', zIndex: 1000, pointerEvents: 'none', background: '#f7f7f7', color: '#000', border: '2px solid #4d0000', borderRadius: 14, boxShadow: '0 14px 40px rgba(0,0,0,.35)', boxSizing: 'border-box', padding: '8px 12px 10px' }}>
            <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 10, letterSpacing: '.04em', lineHeight: 1.2, marginBottom: 6 }}>{titolo}</div>
            {contenuto}
          </div>
        )}
      </div>
    );
  };
  const voceUndo = (etichetta, valore) => (
    <div key={etichetta} style={{ fontSize: 13, lineHeight: 1.45 }}><strong>{etichetta}:</strong> {valore}</div>
  );
  const sezioneUndo = (titolo, voci) => voci.length === 0 ? null : (
    <div key={titolo}>
      <div style={{ borderTop: '1px solid #ccc', margin: '7px 0' }} />
      <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 11, letterSpacing: '.04em', lineHeight: 1.3, marginBottom: 3 }}>{titolo}</div>
      {voci}
    </div>
  );
  const contenutoDatiPrecedenti = () => {
    const d = datiPrecedenti || {}; const an = d.anagrafica || {};
    const anagrafica = [
      an.dataNascita && voceUndo('Data di nascita', formattaData(an.dataNascita)),
      an.altezza && voceUndo('Altezza', `${an.altezza} cm`),
      an.peso && voceUndo('Peso', `${an.peso} kg`),
    ].filter(Boolean);
    const pliche = PLICHE.filter((k) => d.pliche?.[k]).map((k) => voceUndo(PLICHE_LABEL[k], `${d.pliche[k]} mm`));
    const circ = CIRCONFERENZE.filter((k) => d.circonferenze?.[k]).map((k) => voceUndo(CIRCONFERENZE_LABEL[k], `${d.circonferenze[k]} cm`));
    const bia = BIA_CAMPI.filter((k) => d.bia?.[k]).map((k) => voceUndo(BIA_LABEL[k], d.bia[k]));
    if (!anagrafica.length && !pliche.length && !circ.length && !bia.length) return <div style={{ fontSize: 13 }}>Nessun dato nella programmazione precedente.</div>;
    return <>{anagrafica}{sezioneUndo('PLICOMETRIA', pliche)}{sezioneUndo('CIRCONFERENZE', circ)}{sezioneUndo('BIA', bia)}</>;
  };
  const contenutoMacroPrecedenti = () => {
    const d = datiPrecedenti || {};
    const schemi = (d.kcal || []).filter((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi);
    const integratori = (d.integrazione || []).filter((r) => r.selezionato);
    if (!schemi.length && !d.noteMacro?.trim() && !integratori.length) return <div style={{ fontSize: 13 }}>Nessun dato nella programmazione precedente.</div>;
    return (
      <>
        {schemi.map((r, i) => (
          <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}>
            <strong style={{ color: '#4d0000' }}>{schemi.length === 1 ? '•' : (r.nome || '•').toUpperCase()}</strong>{' '}
            <strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{' '}
            <strong>C</strong>{r.carboidrati || '—'} <strong>P</strong>{r.proteine || '—'} <strong>G</strong>{r.grassi || '—'}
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

  return (
    <div>
      {!senzaIntestazione && (
      <div className="scheda-intestazione">
        <div className="riga">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
          <div>
            <div className="scheda-titolo">PROGRAMMAZIONE</div>
            <div className="etichetta">Dott. Vincenzo Cecora — Dottore in Scienze Motorie, Personal Trainer F.I.PE. CONI · Tel. 346 82 72 627 · Instagram @vincech_92</div>
          </div>
        </div>
        <p><strong>Cliente:</strong> {dati.clienteNome || '—'} · <strong>Data scheda:</strong> {formattaData(dati.dataScheda) || '—'}</p>
      </div>
      )}

      {mostra(1) && (
      <section className="sezione">
        <h2>Dati</h2>
        <div className="corpo">
          <h3 className="sottotitolo-dati">ANAGRAFICA</h3>
          <div className="anagrafica">
            {campo('Data di nascita', formattaData(dati.anagrafica?.dataNascita), undefined, { whiteSpace: 'nowrap' })}
            {campo('Età', eta, 'anni', { whiteSpace: 'nowrap' })}
            {campo('Altezza', dati.anagrafica?.altezza, 'cm', { whiteSpace: 'nowrap' })}
            {campo('Peso', dati.anagrafica?.peso, 'kg', { whiteSpace: 'nowrap' })}
          </div>
          <h3 className="sottotitolo-dati">PLICOMETRIA (mm)</h3>
          <div className="griglia">
            {PLICHE.map((k) => campo(PLICHE_LABEL[k], dati.pliche?.[k], 'mm'))}
          </div>
          {jp && (
            <div className="risultato-jp">
              <div>Somma 7 pliche: <strong>{jp.somma.toFixed(1)} mm</strong></div>
              <div>% massa grassa: <strong>{jp.perc.toFixed(1)} %</strong></div>
              {jp.fm != null && <div>Massa grassa: <strong>{jp.fm.toFixed(1)} kg</strong> · Massa magra: <strong>{jp.ffm.toFixed(1)} kg</strong></div>}
            </div>
          )}
          <h3 className="sottotitolo-dati">CIRCONFERENZE (cm)</h3>
          <div className="griglia">
            {CIRCONFERENZE.map((k) => campo(CIRCONFERENZE_LABEL[k], dati.circonferenze?.[k], 'cm'))}
          </div>
          <h3 className="sottotitolo-dati">BIA (bioimpedenza)</h3>
          <div className="griglia">
            {BIA_CAMPI.map((k) => campo(BIA_LABEL[k], dati.bia?.[k]))}
          </div>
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
                  <tr key={i}><td style={{ paddingLeft: 2, paddingRight: 2 }}><strong style={{ color: '#4d0000', whiteSpace: 'pre-wrap' }}>{r.nome || '—'}</strong></td><td><strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}</strong></td><td>{r.carboidrati || '—'}</td><td>{r.proteine || '—'}</td><td>{r.grassi || '—'}</td></tr>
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
        <NoteGenerali titolo="Feedback su macro e kcal" conFame note={dati.feedbackMacro} settimana={settimanaCorrente} onInvia={onFeedbackMacro} onElimina={onEliminaFeedbackMacro} />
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
              <colgroup><col style={{ width: '28%' }} /><col style={{ width: '12%' }} /><col style={{ width: '12%' }} /><col style={{ width: '10%' }} /><col style={{ width: '38%' }} /></colgroup>
              <thead><tr><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Note</th></tr></thead>
              <tbody>
                {righe.map((r, i) => (
                  <tr key={i}>
                    <td><TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{r.tipo === 'cardio' ? (r.attrezzo || '—') : r.nome}</TestoScorrevole></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.tempo || '—') : r.set || '—'}</span></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.penRes ? (String(r.penRes).startsWith('P') ? r.penRes : `P${r.penRes}`) : '—') : r.rep || '—'}</span></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.velocita ? (String(r.velocita).startsWith('V') ? r.velocita : `V${r.velocita}`) : '—') : r.rec || '—'}</span></td>
                    <td><TestoScorrevole className="tecnica-scorrevole">{r.nota || ''}</TestoScorrevole></td>
                  </tr>
                ))}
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
              // Colonna Tecnica allungata in base ai caratteri: testo sempre completo.
              const tecnicaPx = Math.max(64, ...pr.esercizi.map((e) => Math.ceil(((e.tecnica || '—').length) * 7.6) + 18));
              return (
              <div key={pi} style={{ marginBottom: 16 }}>
                {pi > primoVisibile && <div aria-hidden="true" style={{ height: 10, background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', margin: '4px -11px 16px' }} />}
                <div className="riga-programma-settimana">
                  <h3 className="titolo-programma" aria-label={`Programma ${pr.nome}`}><span className="titolo-programma-parola">PROGRAMMA</span><span className="titolo-programma-lettera">{pr.nome}</span></h3>
                  <SelezioneSettimana numeroSettimane={numeroSettimane} valore={settimane[pi] || settimanaCorrente} nomeProgramma={pr.nome} onChange={(settimana) => setSettimane((v) => ({ ...v, [pi]: settimana }))} />
                </div>
                <div className="tabella-scroll"><table className="tabella centrata-verticale" style={{ tableLayout: 'fixed', minWidth: 403 + tecnicaPx }}>
                  <colgroup><col style={{ width: 123 }} /><col style={{ width: 53 }} /><col style={{ width: 53 }} /><col style={{ width: 44 }} /><col style={{ width: 53 }} /><col style={{ width: 78 }} /><col style={{ width: tecnicaPx }} /></colgroup>
                  <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Kg</th><th>Rep chiuse</th><th>Tecnica</th></tr></thead>
                  <tbody>
                    {pr.esercizi.map((e, i) => (
                      <tr key={i}><td><TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{maiuscolaIniziale(e.nome)}</TestoScorrevole></td><td><span className="tecnica-scorrevole">{e.set || '—'}</span></td><td><span className="tecnica-scorrevole">{e.rep || '—'}</span></td><td><span className="tecnica-scorrevole">{e.rec || '—'}</span></td><td>{onKgChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={(e.settimane?.[settimane[pi] || settimanaCorrente]?.kg ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.kg : '')) || ''} onChange={(ev) => onKgChange(pi, i, ev.target.value, settimane[pi] || settimanaCorrente)} placeholder={suggerimentoCaricoSettimana(e, 'kg', settimane[pi] || settimanaCorrente, !dati.prossimoCheck?.data) || "—"} ariaLabel={`Kg ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{(e.settimane?.[settimane[pi] || settimanaCorrente]?.kg ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.kg : '')) || '—'}</span>)}</td><td>{onRepChiuseChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={(e.settimane?.[settimane[pi] || settimanaCorrente]?.repChiuse ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.repChiuse : '')) || ''} onChange={(ev) => onRepChiuseChange(pi, i, ev.target.value, settimane[pi] || settimanaCorrente)} placeholder={suggerimentoCaricoSettimana(e, 'repChiuse', settimane[pi] || settimanaCorrente, !dati.prossimoCheck?.data) || "—"} ariaLabel={`Rep chiuse ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{(e.settimane?.[settimane[pi] || settimanaCorrente]?.repChiuse ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.repChiuse : '')) || '—'}</span>)}</td><td><span className="tecnica-scorrevole">{e.tecnica || '—'}</span></td></tr>
                    ))}
                  </tbody>
                </table></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <NoteGenerali titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali} settimana={settimane[pi] || settimanaCorrente} onInvia={onNotaChange ? (testo, settimana) => onNotaChange(pi, testo, settimana) : undefined} onElimina={onEliminaNota ? (i) => onEliminaNota(pi, i) : undefined} />
                  </div>
                  {(settimane[pi] || settimanaCorrente) === 1 && (() => {
                    const precedente = (programmiPrecedenti || []).find((p) => p.nome === pr.nome) || (programmiPrecedenti || [])[pi];
                    if (!precedente) return null;
                    const vista = programmaPrecedenteUltimaSettimana(precedente);
                    const righe = Math.max(1, vista.esercizi.length);
                    const baseCarattere = righe <= 6 ? 12 : righe <= 8 ? 11 : righe <= 10 ? 10 : righe <= 13 ? 9 : 8;
                    const lunghezzaMax = Math.max(34, ...vista.esercizi.map((e) => String(e.nome || '').length + String(e.tecnica || '').length * 0.8));
                    const carattere = Math.max(6, Math.floor(baseCarattere * (34 / lunghezzaMax) * 10) / 10);
                    const cella = { padding: '1px 2px', borderBottom: '1px solid #e5e5e5', whiteSpace: 'nowrap', lineHeight: 1.05, verticalAlign: 'middle' };
                    const apri = (ev) => { ev.currentTarget.setPointerCapture?.(ev.pointerId); ev.currentTarget.dataset.xInizio = ev.clientX; const r = ev.currentTarget.getBoundingClientRect(); setPrecedenteAperto({ pi, alto: r.top, documento: r.top + window.scrollY }); };
                  const scorri = (ev) => { const inizio = Number(ev.currentTarget.dataset.xInizio); if (!Number.isFinite(inizio)) return; const popup = document.getElementById('popup-precedente-cliente-' + pi); if (popup) popup.scrollLeft = Math.max(0, inizio - ev.clientX); };
                    const chiudi = () => setPrecedenteAperto(null);
                    return (
                      <>
                        <button type="button" className="btn no-stampa" data-no-pull-refresh="1" aria-label={`Tieni premuto e scorri a sinistra per vedere il Programma ${pr.nome} precedente`}
                          style={{ flex: '0 0 auto', marginTop: 14, width: 34, height: 27, minWidth: 34, minHeight: 27, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontSize: 12, fontWeight: 800, lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(precedenteAperto?.pi === pi ? { background: '#fff', color: '#4d0000', border: '2px solid #4d0000' } : { background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', color: '#fff', border: '2px solid #4d0000' }) }}
                          onPointerDown={apri} onPointerMove={scorri} onPointerUp={chiudi} onPointerCancel={chiudi}
                          onContextMenu={(ev) => ev.preventDefault()}
                        ><span aria-hidden="true">P</span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'block', filter: 'drop-shadow(1px 1px 0 rgba(0,0,0,.45)) drop-shadow(-.5px -.5px 0 rgba(255,255,255,.35))' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
                        {precedenteAperto?.pi === pi && (
                          <div id={`popup-precedente-cliente-${pi}`} className="no-stampa" style={{ position: 'absolute', left: '50%', transform: 'translate(-50%, -100%)', top: `${precedenteAperto.documento - 8}px`, width: 'min(99vw, 1100px)', maxHeight: `calc(${precedenteAperto.alto}px - 16px)`, overflowX: 'auto', overflowY: 'hidden', zIndex: 1000, pointerEvents: 'none', background: '#f7f7f7', color: '#000', border: '2px solid #4d0000', borderRadius: 14, boxShadow: '0 14px 40px rgba(0,0,0,.35)', boxSizing: 'border-box' }}>
                            <div style={{ color: '#4d0000', fontWeight: 800, fontSize: 10, letterSpacing: '.04em', padding: '6px 10px 2px', lineHeight: 1.2, whiteSpace: 'nowrap' }}>ULTIMI KG E REP CHIUSE DELLA PROGRAMMAZIONE PRECEDENTE.</div>
                            <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse', tableLayout: 'auto', fontSize: carattere, whiteSpace: 'nowrap' }}>
                              <thead><tr>{['Esercizio', 'Set', 'Rep', 'Rec', 'Kg', 'Rep chiuse', 'Tecnica'].map((h, i) => <th key={h} style={{ ...cella, textAlign: i === 0 ? 'left' : 'center', color: '#666' }}>{h}</th>)}</tr></thead>
                              <tbody>
                                {vista.esercizi.map((e, ei) => (
                                  <tr key={ei}>
                                    <td style={{ ...cella, fontWeight: 700 }}>{e.nome || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center' }}>{e.set || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center' }}>{e.rep || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center' }}>{e.rec || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.kg.precedente ? '#888' : '#000' }}>{e.kg.valore || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center', fontWeight: 700, color: e.repChiuse.precedente ? '#888' : '#000' }}>{e.repChiuse.valore || '—'}</td>
                                    <td style={{ ...cella, textAlign: 'center' }}>{e.tecnica || '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    );
                  })()}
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
            <p><strong>Data:</strong> {formattaData(dati.prossimoCheck?.data) || '—'} · <strong>Ora:</strong> {oraValidaOvuota(dati.prossimoCheck?.ora) || '—'}</p>
          </div>
        </section>
      )}
    </div>
  );
}
