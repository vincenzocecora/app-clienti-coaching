'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { salvaCache, leggiCache, accoda } from '../lib/offline';
import { pulisciScheda, formattaData } from '../lib/scheda';
import { nuovaMetaDiario, revisioneDiario, snapshotTargetMacro } from '../lib/diario-condiviso';
import { dataIsoValida } from '../lib/date-orari';
import { risolutoreAlimenti, unisciDatabaseAlimenti } from '../lib/alimenti';
import {
  giornataPerDiario,
  giornataRinominata,
  normalizzaGiornateSalvate,
  nuovaMetaGiornateSalvate,
  revisioneGiornateSalvate,
} from '../lib/giornate-salvate';
import {
  normalizzaAlimentiPersonalizzati,
  nuovaMetaAlimentiPersonalizzati,
  revisioneAlimentiPersonalizzati,
} from '../lib/alimenti-personalizzati';
import {
  condivisiDaDati,
  datiAlimentazioneUnica,
  programmazioneScadutaCliente,
} from '../lib/alimentazione-unica';
import GeneratoreAlimentare from './GeneratoreAlimentare';
import CalcolatriceMacro from './CalcolatriceMacro';
import ConsigliDatabase from './ConsigliDatabase';
import FiligranaLogo from './FiligranaLogo';
import PulsanteRefresh from './PulsanteRefresh';
import Tendina from './Tendina';

const isoOggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Tre loghi bordeaux, stesso stile (tratto 3.5, estremità tonde),
// liberi senza cerchi intorno, sopra i tasti rettangolari.
const stileLogoAlimentazione = { fill: 'none', stroke: '#4d0000', strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
function LogoGeneratore() {
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 64 64" {...stileLogoAlimentazione}>
      <circle cx="32" cy="32" r="9" />
      <path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6" />
    </svg>
  );
}
function LogoCalcolatrice() {
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 64 64" {...stileLogoAlimentazione}>
      <rect x="16" y="8" width="32" height="48" rx="4" />
      <path d="M23 20h18M23 32h.1M32 32h.1M41 32h.1M23 42h.1M32 42h.1M41 42h.1" strokeWidth="5" />
    </svg>
  );
}
function LogoDatabase() {
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 64 64" {...stileLogoAlimentazione}>
      <rect x="8" y="12" width="48" height="34" rx="4" />
      <path d="M24 56h16M32 46v10" />
      <ellipse cx="32" cy="24" rx="10" ry="4" />
      <path d="M22 24v10c0 2.2 4.5 4 10 4s10-1.8 10-4V24M22 29c0 2.2 4.5 4 10 4s10-1.8 10-4" />
    </svg>
  );
}

// Card Alimentazione nella HOME, stessi colori di Programmazioni:
// testata su fondo bordeaux con bordo bianco, titolo bianco e logo
// in rilievo a destra; sotto, riquadro bianco/argento a menu
// tendina con tasti GENERATORE MACRO/CALCOLATRICE MACRO/DIARIO/
// CONSIGLI E DATABASE e target macro della programmazione
// attiva oggi. A tendina chiusa resta solo la
// testata bordeaux, come Programmazioni.
export function CardAlimentazioneHome({ schede, onApri }) {
  const [aperto, setAperto] = useState(false);
  const oggi = isoOggi();
  const { dati, periodo, schedaAttuale } = useMemo(() => datiAlimentazioneUnica(schede, oggi), [schede, oggi]);
  const scaduta = programmazioneScadutaCliente(schede, oggi);
  const righe = (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi);
  const schedaPeriodo = (schede || []).find((s) => periodo?.schedaId != null && String(s.id) === String(periodo.schedaId)) || schedaAttuale;
  const dataProgrammazione = formattaData(periodo?.dataProgrammazione || dati.dataScheda);
  const dataCheck = formattaData(schedaPeriodo?.dati?.prossimoCheck?.data);
  const tasto = {
    width: '100%',
    minWidth: 0,
    background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)',
    border: '2px solid #4d0000',
    borderRadius: 8,
    padding: '8px 2px',
    fontWeight: 800,
    fontSize: 11,
    letterSpacing: '0.2px',
    lineHeight: 1.15,
    color: '#000',
    cursor: scaduta ? 'not-allowed' : 'pointer',
    opacity: scaduta ? 0.5 : 1,
  };
  return (
    <div className="riquadro-home riquadro-alimentazione" style={{ background: 'transparent', borderRadius: 18, overflow: 'hidden' }}>
      <button type="button" className="testata-alimentazione" aria-expanded={aperto} onClick={() => setAperto(!aperto)} style={{ background: 'none', border: 'none', padding: 14, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
        <span className="titolo-alimentazione" style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>{aperto ? '▾' : '▸'} Alimentazione</span><span aria-hidden="true" className="logo-alimentazione-rilievo" style={{ float: 'right', fontSize: 34, lineHeight: 1, filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><circle cx="32" cy="32" r="27" fill="#fff" stroke="#b4b4b4" strokeWidth="3"/><path d="M22 14v12M17 14v8a5 5 0 0 0 10 0v-8M22 26v24" fill="none" stroke="#4d0000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M42 14c4 5 4 12 0 17v19M42 14v36" fill="none" stroke="#4d0000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
        <div className="didascalia-alimentazione" style={{ fontSize: 12, color: '#f0d9d9', marginTop: 2 }}>
          Generatore e calcolatrice per i macronutrienti attuali, diario alimentare con storico e database
        </div>
      </button>
      <Tendina aperto={aperto}>
        <div className="contenuto-alimentazione" style={{ margin: '0 10px 10px', borderRadius: 12, padding: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span aria-hidden="true" className="logo-tasto-alimentazione" style={{ color: '#4d0000', opacity: scaduta ? 0.5 : 1 }}><LogoGeneratore /></span>
              <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={scaduta} onClick={() => onApri('generatore')} style={tasto}><span className="testo-tasto-alimentazione">GENERATORE<br />MACRO</span></button>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span aria-hidden="true" className="logo-tasto-alimentazione" style={{ color: '#4d0000', opacity: scaduta ? 0.5 : 1 }}><LogoCalcolatrice /></span>
              <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={scaduta} onClick={() => onApri('calcolatrice')} style={tasto}><span className="testo-tasto-alimentazione">CALCOLATRICE<br />MACRO/DIARIO</span></button>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span aria-hidden="true" className="logo-tasto-alimentazione" style={{ color: '#4d0000', opacity: scaduta ? 0.5 : 1 }}><LogoDatabase /></span>
              <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={scaduta} onClick={() => onApri('consigli')} style={tasto}><span className="testo-tasto-alimentazione">CONSIGLI E<br />DATABASE</span></button>
            </div>
          </div>
          <div className="target-alimentazione" style={{ marginTop: 10, borderRadius: 8, padding: '10px 12px' }}>
            <div className="titolo-target-alimentazione" style={{ fontSize: 14.5, letterSpacing: '0.5px' }}>
              TARGET MACRO
            </div>
            {righe.length === 0 && <div className="avviso-target-alimentazione" style={{ fontSize: 12, marginTop: 4 }}>Nessuna riga macro: chiedi al coach di inserirla.</div>}
            {righe.map((r, i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', columnGap: 14, rowGap: 2, fontSize: 12.5, marginTop: 4 }}>
                <span className="nome-riga-target-alimentazione" style={{ minWidth: 34 }}>{r.nome || '•'}</span>
                <span><span className="etichetta-macro-target-alimentazione">K</span><span className="valore-macro-target-alimentazione">{r.target || '—'}</span></span>
                <span><span className="etichetta-macro-target-alimentazione">C</span><span className="valore-macro-target-alimentazione">{r.carboidrati || '—'}</span></span>
                <span><span className="etichetta-macro-target-alimentazione">P</span><span className="valore-macro-target-alimentazione">{r.proteine || '—'}</span></span>
                <span><span className="etichetta-macro-target-alimentazione">G</span><span className="valore-macro-target-alimentazione">{r.grassi || '—'}</span></span>
              </div>
            ))}
            {(dataProgrammazione || dataCheck) && (
              <div className="date-target-alimentazione" style={{ fontSize: 12, marginTop: 6 }}>
                {dataProgrammazione && dataCheck ? `${dataProgrammazione} → ${dataCheck}` : dataProgrammazione || dataCheck}
              </div>
            )}
            {scaduta && (
              <div className="avviso-target-alimentazione" style={{ fontSize: 12, fontWeight: 700, marginTop: 6 }}>
                Programmazione scaduta: contatta il coach per riattivarla.
              </div>
            )}
          </div>
        </div>
      </Tendina>
    </div>
  );
}

// Sezione Alimentazione unica aperta dalla HOME: Generatore,
// Calcolatrice oppure Consigli e Database, una sola copia per cliente. Diario, giornate
// salvate e alimenti creati sono le copie canoniche uniche; ogni
// modifica alza la revisione e viene propagata a tutte le
// programmazioni (Cestino incluso) scrivendo solo le parti
// condivise, senza toccare il resto delle schede. Target macro:
// programmazione attiva nella data (oggi Generatore, data
// selezionata Calcolatrice con snapshot per periodo).
export default function AlimentazioneUnica({ sezione, userId, schede, onChiudi, onSchedeAggiornate }) {
  const oggi = isoOggi();
  const iniziale = useMemo(() => datiAlimentazioneUnica(schede, oggi), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [dati, setDati] = useState(iniziale.dati);
  const datiRef = useRef(iniziale.dati);
  const schedeRef = useRef((schede || []).map((x) => ({ ...x, dati: { ...(x.dati || {}), ...iniziale.condivisi } })));
  const sporcoRef = useRef(iniziale.daPropagare);
  const salvataggioInCorsoRef = useRef(null);
  const salvataggioDaRipetereRef = useRef(false);
  const timerRef = useRef(null);

  const applicaCondivisiLocali = (condivisi) => {
    schedeRef.current = schedeRef.current.map((x) => ({ ...x, dati: { ...(x.dati || {}), ...condivisi } }));
    const cache = leggiCache(`cliente:${userId}`);
    if (cache?.schede) {
      salvaCache(`cliente:${userId}`, {
        ...cache,
        schede: cache.schede.map((x) => ({ ...x, dati: { ...(x.dati || {}), ...condivisi } })),
      });
    }
    if (onSchedeAggiornate) onSchedeAggiornate(schedeRef.current);
  };

  // Scrive le parti condivise in ogni scheda: rilegge, sostituisce
  // solo diario/giornate/alimenti se la revisione locale non è
  // indietro rispetto al server (altra copia più alta vince e viene
  // adottata), controllo ottimistico su updated_at con una riprova.
  // Offline o in errore: coda offline per scheda, come prima.
  const salvaInterno = async () => {
    if (!userId) return;
    const snapshotDati = datiRef.current;
    const condivisi = condivisiDaDati(snapshotDati);
    applicaCondivisiLocali(condivisi);
    const adottati = {};
    for (const scheda of schedeRef.current) {
      const accodaScheda = () => accoda({
        tipo: 'scheda-cliente',
        schedaId: scheda.id,
        clienteId: userId,
        dati: pulisciScheda({ ...(scheda.dati || {}), ...condivisi }),
        baseUpdatedAt: scheda.updated_at || null,
      });
      if (!navigator.onLine) { accodaScheda(); continue; }
      let riuscita = false;
      for (let tentativo = 0; tentativo < 2 && !riuscita; tentativo += 1) {
        try {
          const { data: attuale, error: erroreLettura } = await supabase
            .from('schede').select('dati, updated_at')
            .eq('id', scheda.id).eq('cliente_id', userId).maybeSingle();
          if (erroreLettura || !attuale) break;
          const datiAggiornati = { ...(attuale.dati || {}) };
          let daScrivere = false;
          if (revisioneDiario(attuale.dati) <= (condivisi.diarioAlimentareMeta?.revisione || 0)) {
            datiAggiornati.diarioAlimentare = condivisi.diarioAlimentare;
            datiAggiornati.diarioAlimentareMeta = condivisi.diarioAlimentareMeta;
            daScrivere = true;
          } else {
            adottati.diarioAlimentare = attuale.dati.diarioAlimentare || {};
            adottati.diarioAlimentareMeta = attuale.dati.diarioAlimentareMeta;
          }
          if (revisioneAlimentiPersonalizzati(attuale.dati) <= (condivisi.alimentiPersonalizzatiMeta?.revisione || 0)) {
            datiAggiornati.alimentiPersonalizzati = condivisi.alimentiPersonalizzati;
            datiAggiornati.alimentiPersonalizzatiMeta = condivisi.alimentiPersonalizzatiMeta;
            daScrivere = true;
          } else {
            adottati.alimentiPersonalizzati = attuale.dati.alimentiPersonalizzati || [];
            adottati.alimentiPersonalizzatiMeta = attuale.dati.alimentiPersonalizzatiMeta;
          }
          if (revisioneGiornateSalvate(attuale.dati) <= (condivisi.giornateAlimentariMeta?.revisione || 0)) {
            datiAggiornati.giornateAlimentari = condivisi.giornateAlimentari;
            datiAggiornati.giornateAlimentariMeta = condivisi.giornateAlimentariMeta;
            daScrivere = true;
          } else {
            adottati.giornateAlimentari = attuale.dati.giornateAlimentari || [];
            adottati.giornateAlimentariMeta = attuale.dati.giornateAlimentariMeta;
          }
          if (!daScrivere) { riuscita = true; break; }
          let query = supabase.from('schede')
            .update({ dati: datiAggiornati, updated_at: new Date().toISOString() })
            .eq('id', scheda.id).eq('cliente_id', userId);
          if (attuale.updated_at) query = query.eq('updated_at', attuale.updated_at);
          const { data: aggiornate, error } = await query.select('id, updated_at');
          if (!error && aggiornate?.length) {
            riuscita = true;
            schedeRef.current = schedeRef.current.map((x) => (
              String(x.id) === String(scheda.id) ? { ...x, updated_at: aggiornate[0].updated_at || x.updated_at } : x
            ));
          } else if (error) break;
        } catch { break; }
      }
      if (!riuscita) accodaScheda();
    }
    // Copia server più alta adottata anche qui, senza perdere le
    // modifiche fatte nel frattempo sulle altre parti.
    if (Object.keys(adottati).length && datiRef.current === snapshotDati) {
      const nuovi = { ...datiRef.current, ...adottati };
      datiRef.current = nuovi;
      setDati(nuovi);
      applicaCondivisiLocali(condivisiDaDati(nuovi));
    }
    sporcoRef.current = false;
  };

  const salva = () => {
    if (salvataggioInCorsoRef.current) {
      salvataggioDaRipetereRef.current = true;
      return salvataggioInCorsoRef.current;
    }
    const lavoro = (async () => {
      do {
        salvataggioDaRipetereRef.current = false;
        await salvaInterno();
      } while (salvataggioDaRipetereRef.current);
    })().finally(() => { salvataggioInCorsoRef.current = null; });
    salvataggioInCorsoRef.current = lavoro;
    return lavoro;
  };

  const programmaSalvataggio = () => {
    sporcoRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { timerRef.current = null; salva(); }, 1000);
  };

  // Migrazione copie canoniche da propagare all'apertura.
  useEffect(() => {
    if (iniziale.daPropagare) programmaSalvataggio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull-to-refresh: salva subito le modifiche in attesa.
  useEffect(() => {
    const gestisci = (e) => {
      if (sporcoRef.current) e.detail.promessa = salva();
    };
    window.addEventListener('prima-pull-refresh', gestisci);
    return () => window.removeEventListener('prima-pull-refresh', gestisci);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const aggiornaDati = (nuovi) => {
    datiRef.current = nuovi;
    setDati(nuovi);
    applicaCondivisiLocali(condivisiDaDati(nuovi));
    programmaSalvataggio();
  };

  const aggiornaDiarioAlimentare = (diarioAlimentare) => {
    const base = datiRef.current;
    aggiornaDati({ ...base, diarioAlimentare, diarioAlimentareMeta: nuovaMetaDiario(base.diarioAlimentareMeta) });
  };
  const aggiornaAlimentiPersonalizzati = (elenco) => {
    const base = datiRef.current;
    aggiornaDati({
      ...base,
      alimentiPersonalizzati: normalizzaAlimentiPersonalizzati(elenco),
      alimentiPersonalizzatiMeta: nuovaMetaAlimentiPersonalizzati(base.alimentiPersonalizzatiMeta),
    });
  };
  const risolviAlimento = (base) => risolutoreAlimenti(
    unisciDatabaseAlimenti(base?.alimentiPersonalizzati || [], []),
  );
  const aggiornaGiornateSalvate = (elenco) => {
    const base = datiRef.current;
    aggiornaDati({
      ...base,
      giornateAlimentari: normalizzaGiornateSalvate(elenco, risolviAlimento(base)),
      giornateAlimentariMeta: nuovaMetaGiornateSalvate(base.giornateAlimentariMeta),
    });
  };
  const salvaGiornataSalvata = (giornata) => aggiornaGiornateSalvate([...(datiRef.current.giornateAlimentari || []), giornata]);
  const eliminaGiornataSalvata = (indice) => aggiornaGiornateSalvate((datiRef.current.giornateAlimentari || []).filter((_, j) => j !== indice));
  const rinominaGiornataSalvata = (indice, nome) => aggiornaGiornateSalvate(
    (datiRef.current.giornateAlimentari || []).map((g, j) => (j === indice ? giornataRinominata(g, nome) : g)),
  );
  const salvaGiornataNelDiario = (giornata, data) => {
    const base = datiRef.current;
    if (!dataIsoValida(data)) return;
    const diario = { ...(base.diarioAlimentare || {}) };
    const perDiario = giornataPerDiario(giornata, risolviAlimento(base));
    // Anche dal Generatore/giornate salvate la giornata fissa lo
    // snapshot target della sua data: se il coach cambia i macro
    // durante la programmazione, le giornate prima del cambio
    // restano sui macro di allora e quelle dopo sui nuovi.
    const targetMacro = snapshotTargetMacro(schedeRef.current, data, perDiario.rigaNome);
    diario[data] = targetMacro ? { ...perDiario, targetMacro } : perDiario;
    aggiornaDiarioAlimentare(diario);
  };

  const chiudi = async () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (sporcoRef.current) await salva();
    onChiudi();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', backgroundColor: '#fff' }}>
      <FiligranaLogo />
      <div className="no-stampa" data-barra-sezione="1" style={{ background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
        <button type="button" onClick={chiudi} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
        <PulsanteRefresh style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }} />
      </div>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px', position: 'relative' }}>
        {sezione !== 'consigli' && (
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
              {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', marginTop: 1 }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            </div>
            {sezione === 'generatore' && (
              <button type="button" data-bounce="1" onClick={() => window.dispatchEvent(new Event('generatore-reset'))} style={{ background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontWeight: 800, fontSize: 14, cursor: 'pointer', flexShrink: 0 }}>Reset</button>
            )}
          </div>
        )}
        {sezione === 'generatore'
          ? <GeneratoreAlimentare dati={dati} chiaveCondivisa={userId} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} onSalvaGiornata={salvaGiornataSalvata} onSalvaDiario={salvaGiornataNelDiario} onRinominaGiornata={rinominaGiornataSalvata} onEliminaGiornata={eliminaGiornataSalvata} />
          : sezione === 'calcolatrice'
            ? <CalcolatriceMacro dati={dati} schedeCliente={schedeRef.current} chiaveCondivisa={userId} onChange={aggiornaDiarioAlimentare} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} onSalvaGiornata={salvaGiornataSalvata} onRinominaGiornata={rinominaGiornataSalvata} onEliminaGiornata={eliminaGiornataSalvata} onSalvaDiario={salvaGiornataNelDiario} />
            : <ConsigliDatabase dati={dati} chiaveCondivisa={userId} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} />}
      </div>
    </div>
  );
}
