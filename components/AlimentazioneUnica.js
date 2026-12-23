'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { salvaCache, leggiCache, accoda, schedaInCodaOffline } from '../lib/offline';
import { pulisciScheda, formattaData } from '../lib/scheda';
import { nuovaMetaDiario, revisioneDiario, snapshotTargetMacro, stessoValore } from '../lib/diario-condiviso';
import { adottaCopiaServer, propagazioneNecessaria } from '../lib/revisioni-condivise';
import { dataIsoValida } from '../lib/date-orari';
import { formattaValoreOMancante } from '../lib/numeri-non-negativi';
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
  senzaProgrammazioneCliente,
} from '../lib/alimentazione-unica';
import GeneratoreAlimentare from './GeneratoreAlimentare';
import CalcolatriceMacro from './CalcolatriceMacro';
import ConsigliDatabase from './ConsigliDatabase';
import FiligranaLogo from './FiligranaLogo';
import PulsanteRefresh from './PulsanteRefresh';
import TastoIndietro from './TastoIndietro';
import Tendina from './Tendina';
import StatoVuoto from './StatoVuoto';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { mostraAvviso, mostraAvvisoOfflineUnaVolta, riarmaAvvisoOffline } from '../lib/avvisi';
import { RITARDO_AUTOSAVE_MS, TESTO_SALVATO_TELEFONO, TESTO_SALVATAGGIO_IN_CORSO, TESTO_SALVATO } from '../lib/salvataggio-automatico';

const isoOggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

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
  const { dati } = useMemo(() => datiAlimentazioneUnica(schede, oggi), [schede, oggi]);
  const scaduta = programmazioneScadutaCliente(schede, oggi);
  const senzaProgrammazione = senzaProgrammazioneCliente(schede);
  const bloccatiMacro = scaduta || senzaProgrammazione;
  const righe = (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi);
  // Fondo/bordo/colore dei tasti vivono nella regola unica
  // .tasto-alimentazione di globals.css (argento, radius 6).
  const tasto = {
    flex: 1,
    minWidth: 0,
    minHeight: 45,
    borderRadius: 6,
    padding: '8px 2px',
    fontWeight: 800,
    fontSize: 11,
    letterSpacing: '0.2px',
    lineHeight: 1.15,
    cursor: 'pointer',
  };
  const tastoMacro = {
    ...tasto,
    cursor: bloccatiMacro ? 'not-allowed' : 'pointer',
    opacity: bloccatiMacro ? 0.55 : 1,
  };
  const tastoConsigli = {
    ...tasto,
    cursor: scaduta ? 'not-allowed' : 'pointer',
    opacity: scaduta ? 0.55 : 1,
  };
  return (
    <div className="riquadro-home riquadro-alimentazione">
      <button type="button" className="testata-alimentazione" aria-expanded={aperto} onClick={() => setAperto(!aperto)} style={{ background: 'none', border: 'none', padding: 14, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
        <span className="titolo-alimentazione testo-sfumato-home-sinistra-destra" style={{ fontSize: 16, fontWeight: 700 }}>{aperto ? '▾' : '▸'} Alimentazione</span><span aria-hidden="true" className="logo-alimentazione-rilievo" style={{ float: 'right', fontSize: 34, lineHeight: 1 }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><circle cx="32" cy="32" r="27" fill="#fff" stroke="#b4b4b4" strokeWidth="3"/><path d="M22 14v12M17 14v8a5 5 0 0 0 10 0v-8M22 26v24" fill="none" stroke="#4d0000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M42 14c4 5 4 12 0 17v19M42 14v36" fill="none" stroke="#4d0000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
        <div className="didascalia-alimentazione" style={{ fontSize: 12, marginTop: 2 }}>
          Generatore e calcolatrice per i macronutrienti attuali, diario alimentare con storico e database
        </div>
      </button>
      <Tendina aperto={aperto}>
        <div className="contenuto-alimentazione" style={{ margin: '0 14px 14px', borderRadius: 12, padding: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={bloccatiMacro} onClick={() => onApri('generatore')} style={tastoMacro}><span className="testo-tasto-alimentazione">GENERATORE<br />MACRO</span></button>
            <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={bloccatiMacro} onClick={() => onApri('calcolatrice')} style={tastoMacro}><span className="testo-tasto-alimentazione">CALCOLATRICE<br />MACRO/DIARIO</span></button>
            <button type="button" data-bounce="1" className="tasto-alimentazione" disabled={scaduta} onClick={() => onApri('consigli')} style={tastoConsigli}><span className="testo-tasto-alimentazione">CONSIGLI E<br />DATABASE</span></button>
          </div>
          <div className="target-alimentazione" style={{ marginTop: 10, borderRadius: 8, padding: '10px 12px', position: 'relative', overflow: 'hidden', textAlign: 'center' }}>
            <div aria-hidden="true" className="filigrana-loghi-target-alimentazione">
              <img src="/logo-target-motore.png" alt="" draggable={false} className="logo-target-motore" />
              <img src="/logo-target-calendario.png" alt="" draggable={false} className="logo-target-calendario" />
              <img src="/logo-target-calcolatrice.png" alt="" draggable={false} className="logo-target-calcolatrice" />
              <img src="/logo-target-fogli.png" alt="" draggable={false} className="logo-target-fogli" />
              <img src="/logo-target-monitor.png" alt="" draggable={false} className="logo-target-monitor" />
            </div>
            <div className="titolo-target-alimentazione" style={{ fontSize: 15, lineHeight: 1, letterSpacing: '0.5px', position: 'relative', zIndex: 1, transform: 'scaleY(0.82)', transformOrigin: 'center' }}>
              TARGET MACRO
            </div>
            {senzaProgrammazione
              ? <StatoVuoto suScuro style={{ position: 'relative', zIndex: 1 }}>Nessuna programmazione: Generatore e Calcolatrice saranno disponibili quando il coach ti preparerà la programmazione.</StatoVuoto>
              : righe.length === 0 && <StatoVuoto suScuro style={{ position: 'relative', zIndex: 1 }}>Nessuna riga macro: chiedi al coach di inserirla.</StatoVuoto>}
            {righe.map((r, i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 2, fontSize: 12.5, marginTop: 4, position: 'relative', zIndex: 1 }}>
                <span className="nome-riga-target-alimentazione lettera-bordo-bianco-esterno" data-testo={r.nome || '•'} style={{ minWidth: 34 }}>{r.nome || '•'}</span>
                <span><span className="etichetta-macro-target-alimentazione lettera-bordo-bianco-esterno" data-testo="K">K</span><span className="valore-macro-target-alimentazione">{formattaValoreOMancante(r.target)}</span></span>
                <span><span className="etichetta-macro-target-alimentazione lettera-bordo-bianco-esterno" data-testo="C">C</span><span className="valore-macro-target-alimentazione">{formattaValoreOMancante(r.carboidrati)}</span></span>
                <span><span className="etichetta-macro-target-alimentazione lettera-bordo-bianco-esterno" data-testo="P">P</span><span className="valore-macro-target-alimentazione">{formattaValoreOMancante(r.proteine)}</span></span>
                <span><span className="etichetta-macro-target-alimentazione lettera-bordo-bianco-esterno" data-testo="G">G</span><span className="valore-macro-target-alimentazione">{formattaValoreOMancante(r.grassi)}</span></span>
              </div>
            ))}
            {scaduta && (
              <div className="avviso-target-alimentazione" style={{ fontSize: 12, fontWeight: 700, marginTop: 6, position: 'relative', zIndex: 1 }}>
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
  // Stesso segnale salvataggio di editor e scheda cliente
  // (punto 7), nella barra Indietro: «Salvataggio…» / «Salvato».
  const [salvataggio, setSalvataggio] = useState('');
  // Punto 17: barra mai ferma/vuota — «Salvato sul telefono»
  // finché una scheda del cliente è in coda offline, «Salvato»
  // appena la sincronizzazione la svuota. Avviso locale una sola
  // volta per periodo offline (helper unico in lib/avvisi).
  useEffect(() => {
    const aggiorna = () => setSalvataggio((prev) => (schedaInCodaOffline(null, userId)
      ? TESTO_SALVATO_TELEFONO
      : (prev === TESTO_SALVATO_TELEFONO ? TESTO_SALVATO : prev)));
    aggiorna();
    window.addEventListener('offline-coda', aggiorna);
    window.addEventListener('offline-sincronizzato', aggiorna);
    return () => {
      window.removeEventListener('offline-coda', aggiorna);
      window.removeEventListener('offline-sincronizzato', aggiorna);
    };
  }, [userId]);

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
  // solo diario/giornate/alimenti dove la revisione sul server è
  // indietro (regola unica revisioni: a pari revisione diversa vince
  // e si adotta la copia sul server, eliminazioni non resuscitano),
  // controllo ottimistico su updated_at con una riprova.
  // Offline o in errore: coda offline per scheda, come prima.
  const salvaInterno = async () => {
    if (!userId) return;
    setSalvataggio(TESTO_SALVATAGGIO_IN_CORSO);
    let inCodaOffline = false;
    const snapshotDati = datiRef.current;
    const condivisi = condivisiDaDati(snapshotDati);
    applicaCondivisiLocali(condivisi);
    const adottati = {};
    for (const scheda of schedeRef.current) {
      const accodaScheda = () => { inCodaOffline = true; accoda({
        tipo: 'scheda-cliente',
        schedaId: scheda.id,
        clienteId: userId,
        dati: pulisciScheda({ ...(scheda.dati || {}), ...condivisi }),
        baseUpdatedAt: scheda.updated_at || null,
      }); };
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
          if (propagazioneNecessaria(revisioneDiario(attuale.dati), condivisi.diarioAlimentareMeta?.revisione || 0)) {
            datiAggiornati.diarioAlimentare = condivisi.diarioAlimentare;
            datiAggiornati.diarioAlimentareMeta = condivisi.diarioAlimentareMeta;
            daScrivere = true;
          } else if (adottaCopiaServer(revisioneDiario(attuale.dati), condivisi.diarioAlimentareMeta?.revisione || 0, stessoValore(attuale.dati?.diarioAlimentare, condivisi.diarioAlimentare))) {
            adottati.diarioAlimentare = attuale.dati.diarioAlimentare || {};
            adottati.diarioAlimentareMeta = attuale.dati.diarioAlimentareMeta;
          }
          if (propagazioneNecessaria(revisioneAlimentiPersonalizzati(attuale.dati), condivisi.alimentiPersonalizzatiMeta?.revisione || 0)) {
            datiAggiornati.alimentiPersonalizzati = condivisi.alimentiPersonalizzati;
            datiAggiornati.alimentiPersonalizzatiMeta = condivisi.alimentiPersonalizzatiMeta;
            daScrivere = true;
          } else if (adottaCopiaServer(revisioneAlimentiPersonalizzati(attuale.dati), condivisi.alimentiPersonalizzatiMeta?.revisione || 0, stessoValore(attuale.dati?.alimentiPersonalizzati, condivisi.alimentiPersonalizzati))) {
            adottati.alimentiPersonalizzati = attuale.dati.alimentiPersonalizzati || [];
            adottati.alimentiPersonalizzatiMeta = attuale.dati.alimentiPersonalizzatiMeta;
          }
          if (propagazioneNecessaria(revisioneGiornateSalvate(attuale.dati), condivisi.giornateAlimentariMeta?.revisione || 0)) {
            datiAggiornati.giornateAlimentari = condivisi.giornateAlimentari;
            datiAggiornati.giornateAlimentariMeta = condivisi.giornateAlimentariMeta;
            daScrivere = true;
          } else if (adottaCopiaServer(revisioneGiornateSalvate(attuale.dati), condivisi.giornateAlimentariMeta?.revisione || 0, stessoValore(attuale.dati?.giornateAlimentari, condivisi.giornateAlimentari))) {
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
    // Modifiche arrivate durante il salvataggio restano da
    // salvare: sporco si azzera solo se lo snapshot è ancora
    // l'ultimo (il timer/ripetizione le salva subito dopo).
    if (datiRef.current === snapshotDati) sporcoRef.current = false;
    if (inCodaOffline) {
      // In coda sul telefono e mai perse: stato in barra e avviso
      // una sola volta per periodo offline.
      setSalvataggio(TESTO_SALVATO_TELEFONO);
      mostraAvvisoOfflineUnaVolta();
    } else {
      riarmaAvvisoOffline();
      setSalvataggio(TESTO_SALVATO);
    }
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
    timerRef.current = setTimeout(() => { timerRef.current = null; salva(); }, RITARDO_AUTOSAVE_MS);
  };

  // Migrazione copie canoniche da propagare all'apertura.
  useEffect(() => {
    if (iniziale.daPropagare) programmaSalvataggio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh (tasto aggiorna e pull-to-refresh): salva subito le
  // modifiche in attesa nell'autosave da 500 ms, o aspetta il
  // salvataggio già in corso, prima che la pagina si ricarichi.
  useEffect(() => {
    const gestisci = (e) => {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      if (sporcoRef.current || salvataggioInCorsoRef.current) e.detail.promesse.push(salva());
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
  // Salvataggio manuale (Generatore/Calcolatrice, eccezione
  // dichiarata punto 7): avviso di conferma dopo il tocco.
  const salvaGiornataSalvata = (giornata) => {
    aggiornaGiornateSalvate([...(datiRef.current.giornateAlimentari || []), giornata]);
    mostraAvviso('Giornata salvata in Giornate salvate.', 'ok');
  };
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
    mostraAvviso('Giornata salvata nel diario.', 'ok');
  };

  const chiudi = async () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (sporcoRef.current || salvataggioInCorsoRef.current) await salva();
    onChiudi();
  };

  // Senza programmazione Generatore e Calcolatrice non si aprono,
  // nemmeno da URL diretto ?vista=generatore|calcolatrice o dai
  // vecchi link dentro la scheda: solo l'avviso e Indietro.
  // Consigli e Database restano aperti (non dipendono da una
  // programmazione).
  if (sezione !== 'consigli' && senzaProgrammazioneCliente(schede)) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', backgroundColor: '#fff' }}>
        <FiligranaLogo />
        <div className="no-stampa" data-barra-sezione="1" data-barra-superiore="1" style={{ background: 'linear-gradient(180deg,#4d0000 0%,#330000 100%)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
          <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
          <TastoIndietro variante="barra" onClick={onChiudi} />
          <PulsanteRefresh variante="barra" />
        </div>
        <div style={{ maxWidth: 420, margin: '0 auto', padding: '36px 18px 24px', position: 'relative', textAlign: 'center' }}>
          <h1 style={{ color: '#4d0000', fontSize: 24, lineHeight: 1.2, margin: '0 0 18px' }}>NESSUNA<br />PROGRAMMAZIONE</h1>
          <p style={{ fontSize: 16, lineHeight: 1.55, color: '#1c1c1c', margin: 0 }}>
            Generatore e Calcolatrice saranno disponibili quando il coach ti preparerà la programmazione.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', backgroundColor: '#fff' }}>
      <FiligranaLogo />
      <div className="no-stampa" data-barra-sezione="1" data-barra-superiore="1" style={{ background: 'linear-gradient(180deg,#4d0000 0%,#330000 100%)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
        <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
        <TastoIndietro variante="barra" onClick={chiudi} />
        {salvataggio && <span aria-live="polite" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', color: '#fff', fontSize: 11, fontWeight: 700, pointerEvents: 'none', whiteSpace: 'nowrap' }}>{salvataggio}</span>}
        <PulsanteRefresh variante="barra" />
      </div>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px', position: 'relative' }}>
        {sezione !== 'consigli' && (
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
              {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#555', marginTop: 1 }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            </div>
            {sezione === 'generatore' && (
              <button type="button" data-bounce="1" onClick={() => window.dispatchEvent(new Event('generatore-reset'))} style={{ background: GRADIENTE_BORDEAUX, color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontWeight: 800, fontSize: 14, cursor: 'pointer', flexShrink: 0 }}>Reset</button>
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
