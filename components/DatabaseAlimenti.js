'use client';

import { useEffect, useState } from 'react';
import { pulisciNumeroNonNegativo, testoCampoNumero } from '../lib/numeri-non-negativi';
import { ALIMENTI, cercaAlimenti } from '../lib/alimenti';
import { arricchisciAlimento, formattaValoreNutriente as fmtValore } from '../lib/nutrienti';
import {
  BORDEAUX,
  BORDO_PASTO,
  BtnAzione,
  CampoAlimentazione,
  stileFondoAlimento,
  GRIGIO_MEDIO,
  GRIGIO_SCURO,
  OverlayPagina,
  RigaNutriente,
  TastoMod,
} from './alimentazione-ui';
import TastoX from './TastoX';
import TestoScorrevole from './TestoScorrevole';
import { BadgeEtichetta } from './Badge';
import ConfermaCentrale from './ConfermaCentrale';
import CampoRicerca from './CampoRicerca';
import StatoVuoto from './StatoVuoto';
import { ConfermaEliminaCentrale } from './ConfermaEliminazione';
import {
  chiaveNomeAlimento,
  erroreNomeAlimentoCreato,
  modificaAlimentoPersonalizzato,
} from '../lib/alimenti-personalizzati';


function ValoriDatabase({ alimento, creato, aperto, onToggle, onModifica, onElimina }) {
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
    <div style={{ border: `2px solid ${BORDO_PASTO}`, borderRadius: 8, background: 'rgba(255,255,255,.55)', marginBottom: 6, overflow: 'hidden', contentVisibility: 'auto' }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={aperto}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', ...stileFondoAlimento, color: '#000', padding: '7px 10px', border: 'none', cursor: 'pointer', textAlign: 'left', boxSizing: 'border-box' }}
      >
        <span aria-hidden="true" style={{ color: BORDEAUX, fontWeight: 800, flexShrink: 0 }}>{aperto ? '▾' : '▸'}</span>
        {/* Nome oltre 18 caratteri: scorre da solo nella sua riga
            (componente unico TestoScorrevole, solo con overflow
            reale); fino a 18 resta fermo. Niente puntini. */}
        <TestoScorrevole attivo={a.nome.length > 18} style={{ fontSize: 15, fontWeight: 700, minWidth: 0, flex: 1 }}>{a.nome}</TestoScorrevole>
        {creato && <BadgeEtichetta>CREATO</BadgeEtichetta>}
        <span style={{ marginLeft: 'auto', flexShrink: 0, whiteSpace: 'nowrap', fontSize: 12 }}>
          <strong style={{ color: BORDEAUX }}>{fmtValore(a.kcal, 0)} kcal</strong>
          {' · '}C {fmtValore(a.c)} · P {fmtValore(a.p)} · G {fmtValore(a.g)}
        </span>
      </button>
      {aperto && (
        <div style={{ padding: '2px 10px 6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 24 }}>
            <span style={{ color: GRIGIO_SCURO, fontSize: 11, whiteSpace: 'nowrap' }}>per 100g{a.fonte ? ` · ${a.fonte}` : ''}{a.extraStimati ? ' · valori extra stimati' : ''}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexShrink: 0 }}>
              {creato && onModifica && (
                <TastoMod onClick={() => onModifica(a)} aria-label={`Modifica ${a.nome}`} />
              )}
              {creato && onElimina && (
                <TastoX onClick={() => onElimina(a)} aria-label={`Elimina ${a.nome}`} />
              )}
            </span>
          </div>
          {righe.map(([etichetta, valore, sottovoce]) => (
            <RigaNutriente key={etichetta} etichetta={etichetta} valore={valore} sottovoce={!!sottovoce} />
          ))}
        </div>
      )}
    </div>
  );
}

// Unico Database alimenti dell'app: tasto in alto a Consigli e
// Database in HOME Alimentazione, pagina a tutto schermo.
// Refresh dentro il Database: si resta qui con la stessa ricerca.
export default function DatabaseAlimenti({ dati, chiaveCondivisa, onAlimentiPersonalizzati }) {
  const [aperto, setAperto] = useState(false);
  const [ricerca, setRicerca] = useState('');
  const [alimentoAperto, setAlimentoAperto] = useState('');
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
      const salvato = JSON.parse(window.sessionStorage.getItem(`generatore-unico-database:${chiaveStato}`) || window.sessionStorage.getItem(`calcolatrice-database:${chiaveStato}`) || window.sessionStorage.getItem(`calcolatrice-database:${window.location.pathname}`) || 'null');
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
        `generatore-unico-database:${chiaveStato}`,
        JSON.stringify({ aperto, ricerca }),
      );
    } catch { /* sessione non disponibile: Database resta in pagina */ }
  }, [statoCaricato, chiaveStato, aperto, ricerca]);

  const apriModifica = (alimento) => {
    const originale = personalizzati.find((a) => chiaveNomeAlimento(a.nome) === chiaveNomeAlimento(alimento.nome)) || alimento;
    setAlimentoDaModificare(originale);
    setFormModifica({
      nome: originale.nome || '',
      kcal: testoCampoNumero(originale.kcal),
      c: testoCampoNumero(originale.c),
      p: testoCampoNumero(originale.p),
      g: testoCampoNumero(originale.g),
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
      <BtnAzione
        variante="argento"
        onClick={() => setAperto(true)}
        aria-expanded={aperto}
        style={{ width: '100%', marginBottom: 12 }}
      >
        DATABASE ALIMENTI
      </BtnAzione>
      {aperto && (
        <OverlayPagina
          ariaLabel="Database alimenti"
          onIndietro={() => setAperto(false)}
          clienteNome={dati.clienteNome}
          dataScheda={dati.dataScheda}
        >
            <CampoRicerca
              placeholder="Cerca alimento…"
              valore={ricerca}
              onCambia={setRicerca}
              style={{ marginBottom: 10 }}
              ariaLabel="Cerca alimento nel database"
            />
            <div style={{ fontSize: 12, color: GRIGIO_SCURO, marginBottom: 8 }}>
              {elenco.length} {elenco.length === 1 ? 'alimento' : 'alimenti'} · valori per 100g
            </div>
            {elenco.length
              ? elenco.map((a) => <ValoriDatabase key={a.nome} alimento={a} creato={nomiCreati.has(chiaveNomeAlimento(a.nome))} aperto={alimentoAperto === a.nome} onToggle={() => setAlimentoAperto((nome) => (nome === a.nome ? '' : a.nome))} onModifica={onAlimentiPersonalizzati ? apriModifica : undefined} onElimina={onAlimentiPersonalizzati ? setAlimentoDaEliminare : undefined} />)
              : <StatoVuoto>Nessun alimento trovato.</StatoVuoto>}
        </OverlayPagina>
      )}
      {alimentoDaModificare && (
        <ConfermaCentrale
          titolo="Modifica alimento"
          sottotitolo="Valori per 100g. La modifica vale in tutte le programmazioni."
          onAnnulla={() => { setAlimentoDaModificare(null); setErroreModifica(''); }}
          onConferma={confermaModifica}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12, textAlign: 'left' }}>
            <CampoAlimentazione
              value={formModifica.nome}
              onChange={(e) => { setFormModifica({ ...formModifica, nome: e.target.value }); setErroreModifica(''); }}
              placeholder="Nome alimento"
              aria-label="Nome alimento"
              style={{ width: '100%', fontWeight: 700 }}
            />
            <div style={{ display: 'flex', gap: 5 }}>
              {[['kcal', 'K'], ['c', 'C'], ['p', 'P'], ['g', 'G']].map(([chiave, etichetta]) => (
                <CampoAlimentazione
                  key={chiave}
                  value={formModifica[chiave]}
                  onChange={(e) => { setFormModifica({ ...formModifica, [chiave]: pulisciNumeroNonNegativo(e.target.value) }); setErroreModifica(''); }}
                  placeholder={etichetta}
                  inputMode="decimal"
                  aria-label={etichetta}
                  style={{ flex: 1, minWidth: 0, padding: '2px 4px', textAlign: 'center' }}
                />
              ))}
            </div>
            <div style={{ fontSize: 11, color: GRIGIO_MEDIO }}>Kcal, carboidrati, proteine e grassi per 100g.</div>
            {erroreModifica && <div role="alert" style={{ fontSize: 12, color: '#4d0000', fontWeight: 700 }}>{erroreModifica}</div>}
          </div>
        </ConfermaCentrale>
      )}
      {alimentoDaEliminare && (
        <ConfermaEliminaCentrale
          titolo="Eliminare l’alimento?"
          sottotitolo={`“${alimentoDaEliminare.nome}” sarà eliminato definitivamente da tutte le programmazioni.`}
          onAnnulla={() => setAlimentoDaEliminare(null)}
          onConferma={confermaEliminazione}
        />
      )}
    </>
  );
}
