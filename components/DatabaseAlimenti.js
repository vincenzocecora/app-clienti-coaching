'use client';

import { useEffect, useState } from 'react';
import { pulisciNumeroNonNegativo } from '../lib/numeri-non-negativi';
import { ALIMENTI, cercaAlimenti } from '../lib/alimenti';
import { arricchisciAlimento, formattaValoreNutriente as fmtValore } from '../lib/nutrienti';
import { formattaData } from '../lib/scheda';
import PulsanteRefresh from './PulsanteRefresh';
import ConfermaCentrale from './ConfermaCentrale';
import {
  chiaveNomeAlimento,
  erroreNomeAlimentoCreato,
  modificaAlimentoPersonalizzato,
} from '../lib/alimenti-personalizzati';

const GRADIENTE = 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)';

function ValoriDatabase({ alimento, creato, onModifica, onElimina }) {
  const a = arricchisciAlimento(alimento);
  const kcalMacro = (parseFloat(a.c) || 0) * 4 + (parseFloat(a.p) || 0) * 4 + (parseFloat(a.g) || 0) * 9;
  const righe = [
    ['Calorie', `${fmtValore(a.kcal, 0)} kcal`],
    ['Carboidrati', `${fmtValore(a.c)} g`],
    ['di cui zuccheri', `${fmtValore(a.zuccheri)} g`, true],
    ['Proteine', `${fmtValore(a.p)} g`],
    ['di cui nobili', `${fmtValore(a.proteineNobili)} g`, true],
    ['Grassi', `${fmtValore(a.g)} g`],
    ['di cui saturi', `${fmtValore(a.grassiSaturi)} g`, true],
    ['Fibre', `${fmtValore(a.fibre)} g`],
    ['Sodio', `${fmtValore(a.sodioMg, 0)} mg`],
    ['Potassio', `${fmtValore(a.potassioMg, 0)} mg`],
    ['Rapporto carboidrati / grassi', (parseFloat(a.g) || 0) > 0 ? fmtValore((parseFloat(a.c) || 0) / (parseFloat(a.g) || 0)) : '—'],
    ['Ripartizione macro', kcalMacro > 0
      ? `C ${fmtValore(((parseFloat(a.c) || 0) * 4 / kcalMacro) * 100, 0)}% · P ${fmtValore(((parseFloat(a.p) || 0) * 4 / kcalMacro) * 100, 0)}% · G ${fmtValore(((parseFloat(a.g) || 0) * 9 / kcalMacro) * 100, 0)}%`
      : '—'],
  ];
  return (
    <div style={{ border: '1px solid #ccc', borderRadius: 8, background: 'rgba(255,255,255,.55)', padding: '8px 10px', marginBottom: 8, contentVisibility: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <strong style={{ color: '#4d0000', fontSize: 15, minWidth: 0 }}>{a.nome}</strong>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexShrink: 0 }}>
          <span style={{ color: '#666', fontSize: 11, whiteSpace: 'nowrap' }}>per 100g{a.fonte === 'CREA' ? ' · CREA' : ''}{a.extraStimati ? ' · valori extra stimati' : ''}</span>
          {creato && onModifica && (
            <button type="button" onClick={() => onModifica(a)} aria-label={`Modifica ${a.nome}`} style={{ background: 'none', border: 'none', color: '#888', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}>MOD</button>
          )}
          {creato && onElimina && (
            <button type="button" onClick={() => onElimina(a)} aria-label={`Elimina ${a.nome}`} style={{ background: 'none', border: 'none', color: '#888', fontSize: 15, fontWeight: 700, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
          )}
        </span>
      </div>
      <div style={{ marginTop: 4 }}>
        {righe.map(([etichetta, valore, sottovoce]) => (
          <div key={etichetta} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '3px 2px', borderBottom: '1px solid #e2e2e2', fontSize: sottovoce ? 12 : 13 }}>
            {sottovoce
              ? <span style={{ color: '#000', fontWeight: 400, marginLeft: 18 }}>{etichetta}</span>
              : <strong style={{ color: '#000' }}>{etichetta}</strong>}
            <span style={{ color: '#4d0000', whiteSpace: 'nowrap', fontWeight: sottovoce ? 400 : undefined }}>{valore}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Unico Database alimenti dell'app: tasto in alto a Consigli e
// Database in HOME Alimentazione, pagina a tutto schermo.
// Refresh dentro il Database: si resta qui con la stessa ricerca.
export default function DatabaseAlimenti({ dati, chiaveCondivisa, onAlimentiPersonalizzati }) {
  const [aperto, setAperto] = useState(false);
  const [ricerca, setRicerca] = useState('');
  const [statoCaricato, setStatoCaricato] = useState(false);
  const [alimentoDaModificare, setAlimentoDaModificare] = useState(null);
  const [alimentoDaEliminare, setAlimentoDaEliminare] = useState(null);
  const [formModifica, setFormModifica] = useState({ nome: '', kcal: '', c: '', p: '', g: '' });
  const [erroreModifica, setErroreModifica] = useState('');
  const personalizzati = dati.alimentiPersonalizzati || [];
  const nomiCreati = new Set(personalizzati.map((a) => chiaveNomeAlimento(a.nome)));
  const chiaveStato = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : (typeof window !== 'undefined' ? window.location.pathname : 'scheda');
  const tuttiAlimenti = [...new Map([
    ...ALIMENTI,
    ...(dati.alimentiPersonalizzati || []).map(arricchisciAlimento),
  ].map((a) => [a.nome.toLowerCase(), a])).values()];

  useEffect(() => {
    try {
      const salvato = JSON.parse(window.sessionStorage.getItem(`calcolatrice-database:${chiaveStato}`) || window.sessionStorage.getItem(`calcolatrice-database:${window.location.pathname}`) || 'null');
      if (salvato && typeof salvato === 'object') {
        if (salvato.aperto === true) setAperto(true);
        if (typeof salvato.ricerca === 'string') setRicerca(salvato.ricerca);
      }
    } catch { /* stato Database illeggibile: resta chiuso */ }
    setStatoCaricato(true);
  }, [chiaveStato]);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.sessionStorage.setItem(
        `calcolatrice-database:${chiaveStato}`,
        JSON.stringify({ aperto, ricerca }),
      );
    } catch { /* sessione non disponibile: Database resta in pagina */ }
  }, [statoCaricato, chiaveStato, aperto, ricerca]);

  const apriModifica = (alimento) => {
    const originale = personalizzati.find((a) => chiaveNomeAlimento(a.nome) === chiaveNomeAlimento(alimento.nome)) || alimento;
    setAlimentoDaModificare(originale);
    setFormModifica({
      nome: originale.nome || '',
      kcal: originale.kcal ?? '',
      c: originale.c ?? '',
      p: originale.p ?? '',
      g: originale.g ?? '',
    });
    setErroreModifica('');
  };
  const confermaModifica = () => {
    if (!alimentoDaModificare || !onAlimentiPersonalizzati) return;
    const erroreNome = erroreNomeAlimentoCreato(formModifica.nome, personalizzati, {
      escludiNome: alimentoDaModificare.nome,
    });
    if (erroreNome) { setErroreModifica(erroreNome); return; }
    const { alimento, errore } = modificaAlimentoPersonalizzato(alimentoDaModificare, formModifica);
    if (errore) { setErroreModifica(errore); return; }
    onAlimentiPersonalizzati(personalizzati.map((a) => (
      chiaveNomeAlimento(a.nome) === chiaveNomeAlimento(alimentoDaModificare.nome) ? alimento : a
    )));
    setAlimentoDaModificare(null);
    setErroreModifica('');
  };
  const confermaEliminazione = () => {
    if (!alimentoDaEliminare || !onAlimentiPersonalizzati) return;
    onAlimentiPersonalizzati(personalizzati.filter((a) => (
      chiaveNomeAlimento(a.nome) !== chiaveNomeAlimento(alimentoDaEliminare.nome)
    )));
    setAlimentoDaEliminare(null);
  };

  const elenco = ricerca.trim()
    ? cercaAlimenti(ricerca, tuttiAlimenti, tuttiAlimenti.length).map(({ alimento }) => alimento)
    : [...tuttiAlimenti].sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  return (
    <>
      <button
        type="button"
        onClick={() => setAperto(true)}
        style={{ width: '100%', background: 'transparent', color: '#4d0000', border: '1px solid #4d0000', borderRadius: 8, padding: '10px 4px', fontWeight: 700, fontSize: 12, cursor: 'pointer', marginBottom: 12 }}
      >
        DATABASE ALIMENTI
      </button>
      {aperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', backgroundColor: '#fff' }}>
          <div style={{ background: 'linear-gradient(180deg,#4d0000 0%,#330000 100%)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
            <button type="button" onClick={() => setAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <PulsanteRefresh style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }} />
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <input
              placeholder="Cerca alimento..."
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
              style={{ fontSize: 13, padding: '2px 8px', background: '#fff', color: '#000', boxSizing: 'border-box', width: '100%', marginBottom: 10, fontWeight: 700, height: 31 }}
              aria-label="Cerca alimento nel database"
            />
            <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
              {elenco.length} {elenco.length === 1 ? 'alimento' : 'alimenti'} · valori per 100g
            </div>
            {elenco.length
              ? elenco.map((a) => <ValoriDatabase key={a.nome} alimento={a} creato={nomiCreati.has(chiaveNomeAlimento(a.nome))} onModifica={onAlimentiPersonalizzati ? apriModifica : undefined} onElimina={onAlimentiPersonalizzati ? setAlimentoDaEliminare : undefined} />)
              : <div style={{ fontSize: 13, color: '#666' }}>Nessun alimento trovato.</div>}
          </div>
        </div>
      )}
      {alimentoDaModificare && (
        <ConfermaCentrale
          titolo="Modifica alimento"
          sottotitolo="Valori per 100g. La modifica vale in tutte le programmazioni."
          onAnnulla={() => { setAlimentoDaModificare(null); setErroreModifica(''); }}
          onConferma={confermaModifica}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12, textAlign: 'left' }}>
            <input
              value={formModifica.nome}
              onChange={(e) => { setFormModifica({ ...formModifica, nome: e.target.value }); setErroreModifica(''); }}
              placeholder="Nome alimento"
              aria-label="Nome alimento"
              style={{ width: '100%', height: 31, boxSizing: 'border-box', fontSize: 13, padding: '3px 8px', background: '#fff', color: '#000', fontWeight: 700 }}
            />
            <div style={{ display: 'flex', gap: 5 }}>
              {[['kcal', 'K'], ['c', 'C'], ['p', 'P'], ['g', 'G']].map(([chiave, etichetta]) => (
                <input
                  key={chiave}
                  value={formModifica[chiave]}
                  onChange={(e) => { setFormModifica({ ...formModifica, [chiave]: pulisciNumeroNonNegativo(e.target.value) }); setErroreModifica(''); }}
                  placeholder={etichetta}
                  inputMode="decimal"
                  aria-label={etichetta}
                  style={{ flex: 1, minWidth: 0, height: 31, boxSizing: 'border-box', fontSize: 13, padding: '3px 4px', textAlign: 'center', background: '#fff', color: '#000' }}
                />
              ))}
            </div>
            <div style={{ fontSize: 11, color: '#888' }}>Kcal, carboidrati, proteine e grassi per 100g.</div>
            {erroreModifica && <div role="alert" style={{ fontSize: 12, color: '#4d0000', fontWeight: 700 }}>{erroreModifica}</div>}
          </div>
        </ConfermaCentrale>
      )}
      {alimentoDaEliminare && (
        <ConfermaCentrale
          titolo="Eliminare l’alimento?"
          sottotitolo={`“${alimentoDaEliminare.nome}” sarà eliminato da tutte le programmazioni.`}
          testoConferma="Elimina"
          onAnnulla={() => setAlimentoDaEliminare(null)}
          onConferma={confermaEliminazione}
        />
      )}
    </>
  );
}
