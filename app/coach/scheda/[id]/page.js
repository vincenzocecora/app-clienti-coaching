'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../../../lib/offline';
import { nuovaSchedaVuota, pulisciScheda, formattaData } from '../../../../lib/scheda';
import SchedaEditor from '../../../../components/SchedaEditor';
import SchedaView from '../../../../components/SchedaView';

export default function EditorScheda() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [salvataggio, setSalvataggio] = useState('');
  const [errore, setErrore] = useState('');
  const [modificato, setModificato] = useState(false);
  const [anteprimaClienteVisibile, setAnteprimaClienteVisibile] = useState(false);
  // Cronologia delle versioni precedenti della scheda (solo in memoria,
  // si azzera uscendo dall'editor): il tasto ↩ Annulla operazione
  // riporta la scheda alla versione precedente, ad esempio dopo aver
  // cancellato una riga, un esercizio o una sezione per sbaglio.
  // Lo snapshot viene preso al massimo una volta ogni 2 secondi, così
  // digitare non crea un passo per ogni lettera ma una riga cancellata
  // torna sempre indietro.
  const [storia, setStoria] = useState([]);
  const ultimoPushRef = useRef(0);

  // Copia/incolla del programma di allenamento (solo sezione 6): la copia
  // resta salvata su questo dispositivo, così si apre la scheda di un
  // altro cliente e la si incolla lì. I due tasti stanno a fondo pagina.
  const CHIAVE_COPIA = 'app-clienti-coaching-programma-copiato';
  const [programmiCopiati, setProgrammiCopiati] = useState(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHIAVE_COPIA);
      if (raw) setProgrammiCopiati(JSON.parse(raw));
    } catch { /* clipboard illeggibile: si ignora */ }
  }, []);
  const copiaProgrammi = () => {
    const copia = { programmi: JSON.parse(JSON.stringify((datiRef.current || {}).programmi || [])) };
    try { window.localStorage.setItem(CHIAVE_COPIA, JSON.stringify(copia)); } catch { /* spazio non disponibile */ }
    setProgrammiCopiati(copia);
  };
  const incollaProgrammi = () => {
    if (!programmiCopiati) return;
    const programmi = JSON.parse(JSON.stringify(programmiCopiati.programmi || []));
    // Passa da cambiaDati così l'incolla si può annullare con ↩.
    cambiaDati({ ...(datiRef.current || {}), programmi });
  };
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi.
  const datiRef = useRef(null);
  const baseUpdatedAtRef = useRef(null);
  const userIdRef = useRef(null);
  useEffect(() => { datiRef.current = dati; }, [dati]);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!profile || profile.ruolo !== 'coach') { router.replace('/login'); return; }
      userIdRef.current = user?.id || null;
      let data = null;
      try {
        const r = await supabase.from('schede').select('*').eq('id', params.id).maybeSingle();
        if (!r.error) data = r.data;
      } catch { /* offline: snapshot */ }
      if (data) {
        const cache = leggiCache(`coach:${user.id}`) || {};
        const schede = (cache.schede || []).filter((x) => String(x.id) !== String(data.id));
        salvaCache(`coach:${user.id}`, { ...cache, schede: [data, ...schede] });
      } else {
        data = (leggiCache(`coach:${user.id}`)?.schede || []).find((x) => String(x.id) === String(params.id)) || null;
      }
      if (!data) { setErrore('Scheda non trovata.'); return; }
      baseUpdatedAtRef.current = data.updated_at || null;
      setDati(data.dati || nuovaSchedaVuota());
    });
  }, [params.id, router]);

  const salva = async () => {
    const snapshot = datiRef.current;
    if (!snapshot) return;
    setSalvataggio('Salvataggio…');
    const pulita = pulisciScheda(snapshot);
    if (userIdRef.current) {
      const cache = leggiCache(`coach:${userIdRef.current}`);
      if (cache?.schede) salvaCache(`coach:${userIdRef.current}`, { ...cache, schede: cache.schede.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : x)) });
    }
    let error = null;
    if (!navigator.onLine) {
      accoda({ tipo: 'scheda-coach', schedaId: params.id, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
      error = 'offline';
    } else {
      // Il diario Calcolatrice è del cliente e condiviso tra le sue
      // programmazioni: l'editor non lo modifica, quindi al
      // salvataggio si conserva sempre la copia sul server.
      try {
        const { data: attuale } = await supabase.from('schede').select('dati').eq('id', params.id).maybeSingle();
        if (attuale?.dati) {
          if (attuale.dati.diarioAlimentare !== undefined) pulita.diarioAlimentare = attuale.dati.diarioAlimentare;
          if (attuale.dati.diarioAlimentareMeta !== undefined) pulita.diarioAlimentareMeta = attuale.dati.diarioAlimentareMeta;
        }
      } catch { /* lettura fallita: si salva come prima */ }
      ({ error } = await supabase.from('schede').update({ dati: pulita, updated_at: new Date().toISOString() }).eq('id', params.id));
      if (error) accoda({ tipo: 'scheda-coach', schedaId: params.id, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
    }
    if (error) {
      setSalvataggio('Offline: modifiche salvate sul telefono, sincronizzate al ritorno della rete.');
      if (datiRef.current === snapshot) setModificato(false); else setModificato(true);
    }
    else {
      setSalvataggio('Salvata.');
      // Non fare setDati(pulita): la pulizia toglie le righe vuote e
      // una riga appena aggiunta sparirebbe dall'editor. Lo stato
      // locale resta com'è; solo il dato salvato è pulito.
      // Se i dati sono cambiati durante il salvataggio, resta
      // modificato così parte un altro autosave con i dati nuovi.
      if (datiRef.current === snapshot) setModificato(false);
      else setModificato(true);
    }
  };

  // Salvataggio automatico 2 secondi dopo l'ultima modifica.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Ogni modifica dell'editor passa da qui: prima di applicarla, salva
  // la versione precedente nella cronologia (al massimo ogni 2 secondi).
  const cambiaDati = (nuovi) => {
    const ora = Date.now();
    if (ora - ultimoPushRef.current > 2000) {
      ultimoPushRef.current = ora;
      const precedente = datiRef.current;
      if (precedente) setStoria((s) => [...s.slice(-19), precedente]);
    }
    setDati(nuovi);
    setModificato(true);
  };

  // Riporta la scheda alla versione precedente e la salva in automatico
  // dopo 2 secondi. Un secondo tocco torna alla versione ancora prima.
  const annullaUltima = () => {
    if (!storia.length) return;
    const precedente = storia[storia.length - 1];
    setStoria(storia.slice(0, -1));
    setDati(precedente);
    setModificato(true);
  };

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  // Una scheda cestinata non si modifica dall'editor: si ripristina
  // prima dal Cestino nel pannello coach.
  if (dati.cestinata) {
    return (
      <div>
        <div className="errore">Questa scheda è nel Cestino e non è visibile al cliente.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-invertito-coach" onClick={async () => {
            const rest = { ...dati };
            delete rest.cestinata;
            await supabase.from('schede').update({ dati: rest, updated_at: new Date().toISOString() }).eq('id', params.id);
            setDati(rest);
          }}>Ripristina scheda</button>
          <button className="btn secondario btn-invertito-coach" onClick={() => router.push('/coach')}>← Torna al pannello</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="no-stampa barra-fissa barra-editor" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-salva-invariato" onClick={salva}>Salva</button>
        <button className="btn secondario" onClick={annullaUltima} disabled={storia.length === 0} title="Annulla operazione" style={{ width: 42, height: 42, minWidth: 42, minHeight: 42, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
        <button className="btn secondario" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ width: 42, height: 42, minWidth: 42, minHeight: 42, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
        <button className="btn secondario" onClick={() => router.push('/coach')}>← Torna al pannello</button>
        <button className="btn secondario" onClick={() => window.print()}>exp</button>
        <span className="etichetta">{salvataggio}</span>
      </div>
      <div className="no-stampa">
        <SchedaEditor dati={dati} onChange={cambiaDati} programmiCopiati={programmiCopiati} />
      </div>
      <div style={{ marginTop: 16, position: 'relative' }}>
        <img src="/logo-black.png" alt="" aria-hidden="true" className="no-stampa" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'min(72vw, 420px)', opacity: 0.28, pointerEvents: 'none', zIndex: 0 }} />
        <div className="no-stampa" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: '#4d0000' }}>ANTEPRIMA CLIENTE</h3>
          <button type="button" className="btn btn-invertito-coach" aria-expanded={anteprimaClienteVisibile} aria-controls="anteprima-cliente-editor" onClick={() => setAnteprimaClienteVisibile((v) => !v)}>{anteprimaClienteVisibile ? 'Nascondi' : 'Mostra'}</button>
        </div>
        <div id="anteprima-cliente-editor" className={anteprimaClienteVisibile ? undefined : 'anteprima-cliente-nascosta'}>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ marginBottom: 12 }}>
              {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
              {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', marginTop: 1 }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            </div>
            <SchedaView dati={dati} senzaIntestazione />
          </div>
        </div>
      </div>
      <div className="no-stampa" style={{ display: 'flex', gap: 8, marginTop: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-invertito-coach" onClick={copiaProgrammi}>Copia programma</button>
        <button className="btn btn-invertito-coach" onClick={incollaProgrammi} disabled={!programmiCopiati} title={programmiCopiati ? `Incolla i programmi ${(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')}` : 'Prima copia un programma da un\'altra scheda'}>Incolla programma</button>
        {programmiCopiati && <span className="etichetta">Programma copiato: {(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')} ({(programmiCopiati.programmi || []).reduce((n, p) => n + (p.esercizi || []).length, 0)} esercizi)</span>}
      </div>
    </div>
  );
}
