'use client';

import { useEffect, useMemo, useState } from 'react';
import { formattaData, kcalDaMacro } from '../lib/scheda';
import Tendina from './Tendina';
import { ALIMENTI } from './GeneratoreAlimentare';

const PASTI_BASE = ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO'];
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];
const GRADIENTE = 'linear-gradient(90deg, #3a0000 0%, #4d0000 32%, #4d0000 68%, #3a0000 100%)';

function isoData(data) {
  const anno = data.getFullYear();
  const mese = String(data.getMonth() + 1).padStart(2, '0');
  const giorno = String(data.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

function dataDaIso(iso) {
  const [anno, mese, giorno] = iso.split('-').map(Number);
  return new Date(anno, mese - 1, giorno);
}

function aggiungiGiorni(data, giorni) {
  const nuova = new Date(data);
  nuova.setDate(nuova.getDate() + giorni);
  return nuova;
}

function pastiVuoti() {
  return PASTI_BASE.map((nome) => ({ nome, alimenti: [] }));
}

function valoriAlimento(alimento) {
  const fattore = (parseFloat(String(alimento.grammi).replace(',', '.')) || 0) / 100;
  return {
    kcal: (parseFloat(alimento.kcal) || 0) * fattore,
    c: (parseFloat(alimento.c) || 0) * fattore,
    p: (parseFloat(alimento.p) || 0) * fattore,
    g: (parseFloat(alimento.g) || 0) * fattore,
  };
}

function sommaValori(alimenti) {
  return (alimenti || []).reduce((totale, alimento) => {
    const valori = valoriAlimento(alimento);
    return {
      kcal: totale.kcal + valori.kcal,
      c: totale.c + valori.c,
      p: totale.p + valori.p,
      g: totale.g + valori.g,
    };
  }, { kcal: 0, c: 0, p: 0, g: 0 });
}

function testoValori(valori) {
  return `K${Math.round(valori.kcal)}  C${Math.round(valori.c)}/P${Math.round(valori.p)}/G${Math.round(valori.g)}`;
}

export default function CalcolatriceMacro({ dati, onChange }) {
  const oggi = isoData(new Date());
  const [dataSelezionata, setDataSelezionata] = useState(oggi);
  const [aperti, setAperti] = useState({ 0: true });
  const [ricerca, setRicerca] = useState({});
  const [selezionato, setSelezionato] = useState({});
  const [grammi, setGrammi] = useState({});
  const [calendarioAperto, setCalendarioAperto] = useState(false);
  const [meseCalendario, setMeseCalendario] = useState(oggi);
  const [dataCalendario, setDataCalendario] = useState(oggi);
  const [ricercaData, setRicercaData] = useState('');
  const [erroreData, setErroreData] = useState('');

  const righe = useMemo(
    () => (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi),
    [dati],
  );
  const diario = dati.diarioAlimentare || {};
  const giorno = diario[dataSelezionata] || {};
  const pasti = giorno.pasti?.length ? giorno.pasti : pastiVuoti();
  const rigaIdx = Math.max(0, righe.findIndex((r) => r.nome && r.nome === giorno.rigaNome));
  const riga = righe[rigaIdx] || {};
  const target = {
    c: parseFloat(riga.carboidrati) || 0,
    p: parseFloat(riga.proteine) || 0,
    g: parseFloat(riga.grassi) || 0,
  };
  target.kcal = kcalDaMacro(target.p, target.c, target.g) || parseFloat(riga.target) || 0;

  const totaleGiornata = sommaValori(pasti.flatMap((pasto) => pasto.alimenti || []));
  const rimanenti = {
    kcal: target.kcal - totaleGiornata.kcal,
    c: target.c - totaleGiornata.c,
    p: target.p - totaleGiornata.p,
    g: target.g - totaleGiornata.g,
  };

  useEffect(() => {
    setAperti({ 0: true });
    setRicerca({});
    setSelezionato({});
    setGrammi({});
  }, [dataSelezionata]);

  const salvaGiorno = (nuoviPasti, rigaNome = riga.nome || '') => {
    onChange({
      ...diario,
      [dataSelezionata]: { rigaNome, pasti: nuoviPasti },
    });
  };

  const selezionaRiga = (indice) => {
    salvaGiorno(pasti, righe[indice]?.nome || '');
  };

  const aggiungiPasto = () => {
    const nuoviPasti = [...pasti, { nome: 'SPUNTINO EXTRA', alimenti: [] }];
    setAperti({ ...aperti, [nuoviPasti.length - 1]: true });
    salvaGiorno(nuoviPasti);
  };

  const eliminaPasto = (indice) => {
    salvaGiorno(pasti.filter((_, i) => i !== indice));
  };

  const scegliAlimento = (indicePasto, nome) => {
    setSelezionato({ ...selezionato, [indicePasto]: nome });
    setRicerca({ ...ricerca, [indicePasto]: nome });
  };

  const aggiungiAlimento = (indicePasto) => {
    const nome = selezionato[indicePasto] || (ricerca[indicePasto] || '').trim();
    const alimento = ALIMENTI.find((a) => a.nome.toLowerCase() === nome.toLowerCase());
    const quantita = parseFloat(String(grammi[indicePasto] || '100').replace(',', '.')) || 0;
    if (!alimento || quantita <= 0) return;
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: [...(pasto.alimenti || []), { ...alimento, grammi: quantita }] }
      : pasto);
    salvaGiorno(nuoviPasti);
    setRicerca({ ...ricerca, [indicePasto]: '' });
    setSelezionato({ ...selezionato, [indicePasto]: '' });
    setGrammi({ ...grammi, [indicePasto]: '' });
  };

  const eliminaAlimento = (indicePasto, indiceAlimento) => {
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: (pasto.alimenti || []).filter((_, j) => j !== indiceAlimento) }
      : pasto);
    salvaGiorno(nuoviPasti);
  };

  const aggiornaGrammi = (indicePasto, indiceAlimento, valore) => {
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? {
          ...pasto,
          alimenti: (pasto.alimenti || []).map((alimento, j) => j === indiceAlimento
            ? { ...alimento, grammi: valore }
            : alimento),
        }
      : pasto);
    salvaGiorno(nuoviPasti);
  };

  const dataCorrente = dataDaIso(dataSelezionata);
  const lunedi = aggiungiGiorni(dataCorrente, -((dataCorrente.getDay() + 6) % 7));
  const settimana = Array.from({ length: 7 }, (_, i) => aggiungiGiorni(lunedi, i));
  const meseAnno = dataCorrente.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  const alimentiOrdinati = [...ALIMENTI].sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  const apriCalendario = () => {
    setMeseCalendario(dataSelezionata);
    setDataCalendario(dataSelezionata);
    setRicercaData('');
    setErroreData('');
    setCalendarioAperto(true);
  };

  const cercaData = () => {
    const testo = ricercaData.trim();
    let data = null;
    let m = testo.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
    if (m) data = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    else {
      m = testo.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) data = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    if (!data || Number.isNaN(data.getTime())) {
      setErroreData('Data non valida: usa GG-MM-AAAA.');
      return;
    }
    // Controlla che giorno/mese esistano davvero (es. 31-02 non deve slittare a marzo).
    const parti = testo.includes('-') && testo.split('-')[0].length === 4
      ? testo.split('-').map(Number).reverse()
      : testo.split(/[-\/.]/).map(Number);
    if (data.getDate() !== parti[0] || data.getMonth() + 1 !== parti[1] || data.getFullYear() !== parti[2]) {
      setErroreData('Data non valida: usa GG-MM-AAAA.');
      return;
    }
    setErroreData('');
    setDataCalendario(isoData(data));
    setMeseCalendario(isoData(data));
  };

  const cambiaMeseCalendario = (delta) => {
    const base = dataDaIso(meseCalendario);
    setMeseCalendario(isoData(new Date(base.getFullYear(), base.getMonth() + delta, 1)));
  };

  const meseCalendarioData = dataDaIso(meseCalendario);
  const primoDelMese = new Date(meseCalendarioData.getFullYear(), meseCalendarioData.getMonth(), 1);
  const offsetCalendario = (primoDelMese.getDay() + 6) % 7;
  const giorniNelMese = new Date(meseCalendarioData.getFullYear(), meseCalendarioData.getMonth() + 1, 0).getDate();
  const celleCalendario = Array.from(
    { length: Math.ceil((offsetCalendario + giorniNelMese) / 7) * 7 },
    (_, i) => aggiungiGiorni(primoDelMese, i - offsetCalendario),
  );
  const totaleDataCalendario = sommaValori((diario[dataCalendario]?.pasti || []).flatMap((pasto) => pasto.alimenti || []));
  const meseCalendarioTesto = meseCalendarioData.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

  const titolo = { margin: 0, background: GRADIENTE, color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 8 };
  const campo = { fontSize: 16, padding: '2px 8px', background: '#fff', color: '#000', boxSizing: 'border-box' };

  return (
    <div style={{ paddingBottom: 92 }}>
      <div style={riquadro}>
        <h2 style={titolo}>CALCOLATRICE MACRO</h2>
        <div style={corpo}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <button type="button" aria-label="Settimana precedente" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, -7)))} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 18, cursor: 'pointer', padding: '0 2px' }}>‹</button>
            <button type="button" onClick={apriCalendario} aria-label="Apri calendario completo" style={{ flex: 1, textAlign: 'center', fontWeight: 700, fontSize: 12.5, color: '#4d0000', textTransform: 'capitalize', background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>{meseAnno} ▾</button>
            <button type="button" aria-label="Settimana successiva" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, 7)))} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 18, cursor: 'pointer', padding: '0 2px' }}>›</button>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            {settimana.map((data, i) => {
              const iso = isoData(data);
              const selezionata = iso === dataSelezionata;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setDataSelezionata(iso)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: selezionata ? GRADIENTE : '#fff',
                    color: selezionata ? '#fff' : '#000',
                    border: selezionata || iso === oggi ? '2px solid #4d0000' : '1px solid #ccc',
                    borderRadius: 7,
                    padding: '4px 1px',
                    cursor: 'pointer',
                    fontWeight: selezionata ? 800 : 400,
                  }}
                >
                  <span style={{ display: 'block', fontSize: 9.5 }}>{GIORNI[i]}</span>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{data.getDate()}</span>
                </button>
              );
            })}
          </div>

          <div style={{ fontWeight: 700, fontSize: 13, margin: '13px 0 6px' }}>MACRO DA SEGUIRE</div>
          {righe.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {righe.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => selezionaRiga(i)}
                  style={{
                    textAlign: 'left',
                    background: i === rigaIdx ? '#f6f0f0' : '#fff',
                    border: i === rigaIdx ? '2px solid #4d0000' : '1px solid #ccc',
                    borderRadius: 6,
                    padding: '6px 9px',
                    fontSize: 13,
                    cursor: 'pointer',
                    color: '#000',
                  }}
                >
                  <strong style={{ color: '#4d0000' }}>{r.nome || 'Riga'}</strong>{'  '}
                  <strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{'  '}
                  <strong>C</strong>{r.carboidrati || '—'}/<strong>P</strong>{r.proteine || '—'}/<strong>G</strong>{r.grassi || '—'}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: '#666' }}>Nessuna riga macro nella scheda: chiedi al coach di inserirla.</div>
          )}
        </div>
      </div>

      {pasti.map((pasto, indicePasto) => {
        const aperto = !!aperti[indicePasto];
        const totalePasto = sommaValori(pasto.alimenti || []);
        const testoRicerca = (ricerca[indicePasto] || '').trim();
        const suggerimenti = testoRicerca && selezionato[indicePasto] !== testoRicerca
          ? alimentiOrdinati.filter((a) => a.nome.toLowerCase().includes(testoRicerca.toLowerCase())).slice(0, 8)
          : [];
        return (
          <div key={`${pasto.nome}-${indicePasto}`} style={riquadro}>
            <div style={{ background: GRADIENTE, color: '#fff', display: 'flex', alignItems: 'center', paddingRight: 8 }}>
              <button
                type="button"
                onClick={() => setAperti({ ...aperti, [indicePasto]: !aperto })}
                style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px', cursor: 'pointer' }}
              >
                {aperto ? '▾' : '▸'} {pasto.nome}
              </button>
              {!aperto && <span style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>{testoValori(totalePasto)}</span>}
              {pasto.nome === 'SPUNTINO EXTRA' && (
                <button type="button" aria-label="Elimina spuntino extra" onClick={() => eliminaPasto(indicePasto)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer', padding: '0 0 0 7px' }}>×</button>
              )}
            </div>
            <Tendina aperto={aperto}>
              <div style={corpo}>
                {(pasto.alimenti || []).map((alimento, indiceAlimento) => (
                  <div key={indiceAlimento} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '2px 0' }}>
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {alimento.nome}
                    </span>
                    <input
                      value={alimento.grammi}
                      onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, e.target.value)}
                      inputMode="decimal"
                      aria-label={`Grammi ${alimento.nome}`}
                      style={{ fontSize: 16, padding: '1px 4px', width: 54, flex: '0 0 54px', textAlign: 'center', background: '#fff', color: '#000', border: '2px solid #4d0000', borderRadius: 4, boxSizing: 'border-box' }}
                    />
                    <span style={{ fontSize: 12.5 }}>g</span>
                    <span style={{ fontSize: 9, color: '#777', whiteSpace: 'nowrap' }}>{testoValori(valoriAlimento(alimento))}</span>
                    <button type="button" aria-label={`Elimina ${alimento.nome}`} onClick={() => eliminaAlimento(indicePasto, indiceAlimento)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, cursor: 'pointer', padding: 0 }}>×</button>
                  </div>
                ))}

                <div style={{ display: 'flex', gap: 5, marginTop: (pasto.alimenti || []).length ? 7 : 0 }}>
                  <select
                    value=""
                    onChange={(e) => scegliAlimento(indicePasto, e.target.value)}
                    style={{ ...campo, padding: '2px 4px', width: 92, flex: '0 0 92px' }}
                    aria-label={`Aggiungi alimento ${pasto.nome}`}
                  >
                    <option value="">+ Alimenti</option>
                    {alimentiOrdinati.map((a) => (
                      <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Cerca alimento…"
                    value={ricerca[indicePasto] || ''}
                    onChange={(e) => {
                      setRicerca({ ...ricerca, [indicePasto]: e.target.value });
                      setSelezionato({ ...selezionato, [indicePasto]: '' });
                    }}
                    style={{ ...campo, flex: 1, minWidth: 0 }}
                    aria-label={`Cerca alimento ${pasto.nome}`}
                  />
                  <input
                    placeholder="g"
                    inputMode="decimal"
                    value={grammi[indicePasto] || ''}
                    onChange={(e) => setGrammi({ ...grammi, [indicePasto]: e.target.value })}
                    style={{ ...campo, padding: '2px 4px', width: 48, flex: '0 0 48px', textAlign: 'center' }}
                    aria-label={`Grammi ${pasto.nome}`}
                  />
                  <button
                    type="button"
                    aria-label={`Aggiungi alimento a ${pasto.nome}`}
                    onClick={() => aggiungiAlimento(indicePasto)}
                    style={{ background: '#4d0000', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 12px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    ✓
                  </button>
                </div>

                {suggerimenti.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                    {suggerimenti.map((a) => (
                      <button
                        key={a.nome}
                        type="button"
                        onClick={() => scegliAlimento(indicePasto, a.nome)}
                        style={{ textAlign: 'left', background: '#fff', color: '#000', border: '1px solid #ddd', borderRadius: 6, padding: '7px 9px', fontSize: 13, cursor: 'pointer' }}
                      >
                        {a.nome} <span style={{ fontSize: 9, color: '#777' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: '1px solid #ccc', marginTop: 8, paddingTop: 6 }}>
                  <strong style={{ color: '#4d0000', fontSize: 12.5 }}>Totale pasto</strong>
                  <strong style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}>{testoValori(totalePasto)}</strong>
                </div>
              </div>
            </Tendina>
          </div>
        );
      })}

      <button
        type="button"
        onClick={aggiungiPasto}
        style={{
          width: '100%',
          background: 'rgba(255,255,255,.55)',
          color: '#4d0000',
          border: '2px dashed #4d0000',
          borderRadius: 8,
          padding: '8px 10px',
          fontWeight: 700,
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        + Aggiungi pasto
      </button>

      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 6,
          background: '#fff',
          borderTop: '3px solid #4d0000',
          padding: '8px 12px calc(8px + env(safe-area-inset-bottom))',
        }}
      >
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ color: '#4d0000', fontSize: 12.5 }}>TOTALE GIORNATA</strong>
            <strong style={{ color: '#000', fontSize: 14, whiteSpace: 'nowrap' }}>{testoValori(totaleGiornata)}</strong>
          </div>
          {righe.length > 0 && (
            <div style={{ textAlign: 'right', color: '#666', fontSize: 11, marginTop: 2 }}>
              Mancano su {riga.nome || 'riga macro'}: {testoValori(rimanenti)}
            </div>
          )}
        </div>
      </div>

      {calendarioAperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 20, overflowY: 'auto', background: '#fff' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setCalendarioAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 12 }}>CALENDARIO</span>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <div style={riquadro}>
              <h2 style={titolo}>CALENDARIO</h2>
              <div style={corpo}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <input
                    placeholder="Cerca data: GG-MM-AAAA"
                    value={ricercaData}
                    onChange={(e) => setRicercaData(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') cercaData(); }}
                    inputMode="numeric"
                    style={{ ...campo, flex: 1, minWidth: 0 }}
                    aria-label="Cerca data"
                  />
                  <button type="button" onClick={cercaData} style={{ background: '#4d0000', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 18px', fontWeight: 800, cursor: 'pointer' }}>Vai</button>
                </div>
                {erroreData && <div style={{ color: '#4d0000', fontSize: 12, marginTop: 5 }}>{erroreData}</div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '12px 0 6px' }}>
                  <button type="button" aria-label="Mese precedente" onClick={() => cambiaMeseCalendario(-1)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 22, cursor: 'pointer', padding: '0 4px' }}>‹</button>
                  <div style={{ flex: 1, textAlign: 'center', fontWeight: 800, fontSize: 16, color: '#4d0000', textTransform: 'capitalize' }}>{meseCalendarioTesto}</div>
                  <button type="button" aria-label="Mese successivo" onClick={() => cambiaMeseCalendario(1)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 22, cursor: 'pointer', padding: '0 4px' }}>›</button>
                </div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
                  {GIORNI.map((giorno) => (
                    <div key={giorno} style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666' }}>{giorno}</div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {celleCalendario.map((data) => {
                    const iso = isoData(data);
                    const altroMese = data.getMonth() !== meseCalendarioData.getMonth();
                    const selezionata = iso === dataCalendario;
                    const compilata = (diario[iso]?.pasti || []).some((pasto) => (pasto.alimenti || []).length > 0);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => { setDataCalendario(iso); if (altroMese) setMeseCalendario(iso); }}
                        style={{
                          flex: '1 0 calc((100% - 30px) / 7)',
                          minWidth: 0,
                          height: 52,
                          background: selezionata ? GRADIENTE : compilata ? '#f6f0f0' : '#fff',
                          color: selezionata ? '#fff' : altroMese ? '#aaa' : '#000',
                          border: selezionata || iso === oggi ? '2px solid #4d0000' : '1px solid #ccc',
                          borderRadius: 7,
                          cursor: 'pointer',
                          fontSize: 15,
                          fontWeight: selezionata ? 800 : 400,
                          position: 'relative',
                          padding: 0,
                        }}
                      >
                        {data.getDate()}
                        {compilata && (
                          <span style={{ position: 'absolute', left: '50%', bottom: 6, transform: 'translateX(-50%)', width: 6, height: 6, borderRadius: '50%', background: selezionata ? '#fff' : '#4d0000' }} />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#666', fontSize: 12, marginTop: 10 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#4d0000', display: 'inline-block' }} />
                  Giornata compilata
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#f6f0f0', border: '1px solid #4d0000', borderRadius: 7, padding: '7px 9px', marginTop: 10 }}>
                  <strong style={{ color: '#4d0000', fontSize: 13 }}>{formattaData(dataCalendario)}</strong>
                  <strong style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}>{testoValori(totaleDataCalendario)}</strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setDataSelezionata(dataCalendario); setCalendarioAperto(false); }}
              style={{ width: '100%', background: GRADIENTE, color: '#fff', border: 'none', borderRadius: 8, padding: '11px 10px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
            >
              Apri giornata
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
