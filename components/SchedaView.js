'use client';

import {
  BIA_CAMPI, BIA_LABEL, CIRCONFERENZE, CIRCONFERENZE_LABEL,
  PLICHE, PLICHE_LABEL, TECNICHE_SPIEGAZIONE,
  calcolaEta, jacksonPollock, kcalDaMacro, maiuscolaIniziale, tecnicheSelezionate, formattaData,
} from '../lib/scheda';
import CampoMultiriga from './CampoMultiriga';
import NoteGenerali from './NoteGenerali';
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
export default function SchedaView({ dati, onKgChange, onRepChiuseChange, onNotaChange, onEliminaNota, onFeedbackMacro, onEliminaFeedbackMacro, sezioni, senzaIntestazione }) {
  const [settimane, setSettimane] = useState({});
  const inizio = dati.dataScheda ? new Date(dati.dataScheda) : null;
  const fine = dati.prossimoCheck?.data ? new Date(dati.prossimoCheck.data) : null;
  const numeroSettimane = inizio && fine && fine > inizio ? Math.max(1, Math.ceil((fine - inizio) / (7 * 24 * 60 * 60 * 1000))) : 6;
  const settimanaCorrente = inizio ? Math.min(numeroSettimane, Math.max(1, Math.floor((new Date() - inizio) / (7 * 24 * 60 * 60 * 1000)) + 1)) : 1;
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

  return (
    <div>
      {!senzaIntestazione && (
      <div className="scheda-intestazione">
        <div className="riga">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
          <div>
            <div className="scheda-titolo">PROGRAMMAZIONE</div>
            <div className="etichetta">Dott. Vincenzo Cecora — Dottore in Scienze Motorie, Personal Trainer F.I.PE. CONI · Via Adriano 3, Pozzuoli · Tel. 346 82 72 627 · Instagram @vincech_92</div>
          </div>
        </div>
        <p><strong>Cliente:</strong> {dati.clienteNome || '—'} · <strong>Data scheda:</strong> {formattaData(dati.dataScheda) || '—'}</p>
      </div>
      )}

      {mostra(1) && (
      <section className="sezione">
        <h2>Dati</h2>
        <div className="corpo">
          <h3 className="sottotitolo-dati">Anagrafica</h3>
          <div className="anagrafica">
            {campo('Data di nascita', formattaData(dati.anagrafica?.dataNascita), undefined, { whiteSpace: 'nowrap' })}
            {campo('Età', eta, 'anni', { whiteSpace: 'nowrap' })}
            {campo('Altezza', dati.anagrafica?.altezza, 'cm', { whiteSpace: 'nowrap' })}
            {campo('Peso', dati.anagrafica?.peso, 'kg', { whiteSpace: 'nowrap' })}
          </div>
          <h3 className="sottotitolo-dati">Plicometria (mm)</h3>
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
          <h3 className="sottotitolo-dati">Circonferenze (cm)</h3>
          <div className="griglia">
            {CIRCONFERENZE.map((k) => campo(CIRCONFERENZE_LABEL[k], dati.circonferenze?.[k], 'cm'))}
          </div>
          <h3 className="sottotitolo-dati">BIA (bioimpedenza)</h3>
          <div className="griglia">
            {BIA_CAMPI.map((k) => campo(BIA_LABEL[k], dati.bia?.[k]))}
          </div>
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

      {mostra(2) && (
        <NoteGenerali titolo="Feedback su macro e kcal" conFame note={dati.feedbackMacro} settimana={settimanaCorrente} onInvia={onFeedbackMacro} onElimina={onEliminaFeedbackMacro} />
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
                    <td><span className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{r.tipo === 'cardio' ? (r.attrezzo || '—') : r.nome}</span></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.tempo || '—') : r.set || '—'}</span></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.penRes ? (String(r.penRes).startsWith('P') ? r.penRes : `P${r.penRes}`) : '—') : r.rep || '—'}</span></td>
                    <td><span className="tecnica-scorrevole">{r.tipo === 'cardio' ? (r.velocita ? (String(r.velocita).startsWith('V') ? r.velocita : `V${r.velocita}`) : '—') : r.rec || '—'}</span></td>
                    <td><span className="tecnica-scorrevole">{r.nota || ''}</span></td>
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
              // Colonna Tecnica allungata in base ai caratteri: testo sempre completo.
              const tecnicaPx = Math.max(64, ...pr.esercizi.map((e) => Math.ceil(((e.tecnica || '—').length) * 7.6) + 18));
              return (
              <div key={pi} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 className="titolo-programma" style={{ margin: 0 }}>Programma {pr.nome}</h3>
                  <select aria-label={`Settimana Programma ${pr.nome}`} value={settimane[pi] || settimanaCorrente} onChange={(ev) => setSettimane((v) => ({ ...v, [pi]: Number(ev.target.value) }))} style={{ fontSize: 12.5, padding: '3px 6px', border: '1px solid #4d0000', borderRadius: 6, color: '#4d0000', background: '#fff', fontWeight: 700 }}>
                    {Array.from({ length: numeroSettimane }, (_, n) => <option key={n + 1} value={n + 1}>Settimana {n + 1}</option>)}
                  </select>
                </div>
                <div className="tabella-scroll"><table className="tabella centrata-verticale" style={{ tableLayout: 'fixed', minWidth: 403 + tecnicaPx }}>
                  <colgroup><col style={{ width: 123 }} /><col style={{ width: 53 }} /><col style={{ width: 53 }} /><col style={{ width: 44 }} /><col style={{ width: 53 }} /><col style={{ width: 78 }} /><col style={{ width: tecnicaPx }} /></colgroup>
                  <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Kg</th><th>Rep chiuse</th><th>Tecnica</th></tr></thead>
                  <tbody>
                    {pr.esercizi.map((e, i) => (
                      <tr key={i}><td><span className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{maiuscolaIniziale(e.nome)}</span></td><td><span className="tecnica-scorrevole">{e.set || '—'}</span></td><td><span className="tecnica-scorrevole">{e.rep || '—'}</span></td><td><span className="tecnica-scorrevole">{e.rec || '—'}</span></td><td>{onKgChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={(e.settimane?.[settimane[pi] || settimanaCorrente]?.kg ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.kg : '')) || ''} onChange={(ev) => onKgChange(pi, i, ev.target.value, settimane[pi] || settimanaCorrente)} placeholder={(e.settimane?.[(settimane[pi] || settimanaCorrente) - 1]?.kg ?? ((settimane[pi] || settimanaCorrente) === 2 ? e.kg : "")) || "—"} ariaLabel={`Kg ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{(e.settimane?.[settimane[pi] || settimanaCorrente]?.kg ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.kg : '')) || '—'}</span>)}</td><td>{onRepChiuseChange ? (
                        <CampoMultiriga scorrevole className="input-kg-rep" value={(e.settimane?.[settimane[pi] || settimanaCorrente]?.repChiuse ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.repChiuse : '')) || ''} onChange={(ev) => onRepChiuseChange(pi, i, ev.target.value, settimane[pi] || settimanaCorrente)} placeholder={(e.settimane?.[(settimane[pi] || settimanaCorrente) - 1]?.repChiuse ?? ((settimane[pi] || settimanaCorrente) === 2 ? e.repChiuse : "")) || "—"} ariaLabel={`Rep chiuse ${e.nome || ''}`} />
                      ) : (<span className="tecnica-scorrevole">{(e.settimane?.[settimane[pi] || settimanaCorrente]?.repChiuse ?? ((settimane[pi] || settimanaCorrente) === 1 ? e.repChiuse : '')) || '—'}</span>)}</td><td><span className="tecnica-scorrevole">{e.tecnica || '—'}</span></td></tr>
                    ))}
                  </tbody>
                </table></div>
                <NoteGenerali note={pr.noteGenerali} settimana={settimane[pi] || settimanaCorrente} onInvia={onNotaChange ? (testo, settimana) => onNotaChange(pi, testo, settimana) : undefined} onElimina={onEliminaNota ? (i) => onEliminaNota(pi, i) : undefined} />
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
            <p><strong>Data:</strong> {formattaData(dati.prossimoCheck?.data) || '—'} · <strong>Ora:</strong> {dati.prossimoCheck?.ora || '—'}</p>
          </div>
        </section>
      )}
    </div>
  );
}
