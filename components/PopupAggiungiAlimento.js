'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CampoRicerca from './CampoRicerca';
import CercaSulWeb from './CercaSulWeb';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import TastoX from './TastoX';
import {
  BORDO,
  BORDEAUX,
  CampoGrammi,
  GRADIENTE_BORDEAUX,
  GRADIENTE_ARGENTO,
  SuggerimentoAlimento,
  stileFondoAlimento,
} from './alimentazione-ui';
import { cercaAlimenti, selezionaGrammatura } from '../lib/alimenti';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { calcolaTotaliAlimenti, idStabileAlimento } from '../lib/giornate-salvate';
import { formattaIntero, pulisciNumeroNonNegativo, testoCampoNumero, testoValoriAlimento } from '../lib/numeri-non-negativi';

function nomePastoTitolo(nome) {
  const testo = String(nome || '').toLowerCase();
  return testo ? testo.charAt(0).toUpperCase() + testo.slice(1) : '';
}

function testoValori(valori) {
  return `K${formattaIntero(valori.kcal)}  C${formattaIntero(valori.c)}  P${formattaIntero(valori.p)}  G${formattaIntero(valori.g)}`;
}

// Pop-up unico del tasto + (Vincenzo 2026-12-28), compatto e
// centrato nell'area utile sotto TOTALE GIORNATA (anteprima
// approvata): bordo superiore sempre almeno 8px sotto TOTALE,
// a tastiera aperta centrato tra TOTALE e tastiera, altezza
// sul contenuto con tetto all'area utile, liste a scroll
// indipendente, nessuno spazio vuoto, Fatto - Chiudi
// 46px fissi subito sotto la lista in ogni stato. Ricerca come
// la barra normale: suggerimenti mentre si scrive, Cerca sul web
// e icona codice a barre identiche. MANUALE: alimento scelto ->
// grammatura selezionata + OK -> entra in lista e il pop-up
// resta aperto. AUTOMATICO: alimento scelto entra subito con
// grammatura automatica, pop-up resta aperto. Focus totale
// sulla ricerca (Vincenzo 2026-12-28): appena si tocca/scrive
// nella ricerca, e per tutta la grammatura MANUALE, la lista
// Aggiunti scompare; quando l'alimento e inserito ricompare
// tutto aggiornato. Stessa regola AUTOMATICO, web e codice a
// barre. Ogni alimento in lista ha FIX/sblocca ed elimina
// toccabili senza chiudere.
// Sessione in bozza (gestita da GeneratoreUnico): X in alto
// annulla tutte le modifiche, Fatto - Chiudi conferma e salva.
export default function PopupAggiungiAlimento({
  nomePasto,
  modalita,
  tuttiAlimenti,
  alimentiPasto,
  onAggiungi,
  onElimina,
  onCommutaFix,
  onUsaEsterno,
  onAnnulla,
  onConferma,
}) {
  useBloccoScrollPopupCentrale(true);
  const [ricerca, setRicerca] = useState('');
  const [selezionato, setSelezionato] = useState(null);
  const [grammi, setGrammi] = useState('100');
  const [codiceAperto, setCodiceAperto] = useState(false);
  // Fase ricerca attiva dal tocco/scrittura dell'utente nella
  // barra (non dal focus automatico all'apertura o dopo un
  // inserimento: in quegli stati la lista Aggiunti si vede).
  const [ricercaAttiva, setRicercaAttiva] = useState(false);
  const [confermaEliminaId, setConfermaEliminaId] = useState(null);
  const sfondoRef = useRef(null);
  const ricercaRef = useRef(null);
  const aggiuntiRef = useRef(null);
  const manuale = modalita === 'manuale';
  const titoloPasto = nomePastoTitolo(nomePasto);
  // Unica regola visibilita Aggiunti: nascosti in fase ricerca,
  // con testo/suggerimenti, grammatura selezionata o scanner
  // aperto; visibili a ricerca vuota senza selezione, cioe
  // all'apertura e appena un alimento e stato inserito.
  const mostraAggiunti = !ricercaAttiva && !ricerca.trim() && !selezionato && !codiceAperto;

  // Posizione unica nell'area utile sotto TOTALE GIORNATA:
  // lo sfondo occupa la viewport visiva (altezza e offsetTop
  // assoluti, ricalcolati uguali a ogni evento, nessuna
  // correzione accumulata: a tastiera aperta il fondo e il
  // bordo superiore della tastiera) e il padding superiore e
  // il bordo inferiore reale di TOTALE + 8px, cosi il riquadro
  // centrato con alignItems center non copre mai TOTALE e
  // resta tra TOTALE e tastiera. TOTALE resta sopra il velo
  // (zIndex in GeneratoreUnico solo a pop-up aperto).
  useLayoutEffect(() => {
    const sfondo = sfondoRef.current;
    if (!sfondo) return undefined;
    const viewportVisiva = window.visualViewport;
    const posiziona = () => {
      const totale = document.querySelector('.totale-giornata-fisso');
      const fondoTotale = totale ? totale.getBoundingClientRect().bottom : 0;
      const altezzaVisiva = viewportVisiva?.height || window.innerHeight;
      const spostamento = viewportVisiva?.offsetTop || 0;
      sfondo.style.height = `${altezzaVisiva}px`;
      sfondo.style.transform = spostamento ? `translate3d(0, ${spostamento}px, 0)` : '';
      sfondo.style.paddingTop = `${Math.max(0, fondoTotale + 8)}px`;
      // A tastiera aperta il fondo area e la tastiera stessa:
      // solo 12px di riserva, la safe-area inferiore e coperta.
      sfondo.style.paddingBottom = window.innerHeight - altezzaVisiva > 120
        ? '12px'
        : 'calc(12px + env(safe-area-inset-bottom))';
    };
    posiziona();
    const raf = requestAnimationFrame(posiziona);
    viewportVisiva?.addEventListener('resize', posiziona, { passive: true });
    viewportVisiva?.addEventListener('scroll', posiziona, { passive: true });
    window.addEventListener('resize', posiziona, { passive: true });
    window.addEventListener('orientationchange', posiziona, { passive: true });
    window.addEventListener('pageshow', posiziona, { passive: true });
    document.addEventListener('focusin', posiziona, { passive: true });
    document.addEventListener('focusout', posiziona, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      viewportVisiva?.removeEventListener('resize', posiziona);
      viewportVisiva?.removeEventListener('scroll', posiziona);
      window.removeEventListener('resize', posiziona);
      window.removeEventListener('orientationchange', posiziona);
      window.removeEventListener('pageshow', posiziona);
      document.removeEventListener('focusin', posiziona);
      document.removeEventListener('focusout', posiziona);
    };
  }, []);

  const suggerimenti = useMemo(
    () => (ricerca.trim() ? cercaAlimenti(ricerca.trim(), tuttiAlimenti, 30) : []),
    [ricerca, tuttiAlimenti],
  );
  const numeroGrammi = parseFloat(String(grammi).replace(',', '.'));
  const grammiValidi = Number.isFinite(numeroGrammi) && numeroGrammi > 0;
  const valoriSelezionato = selezionato && grammiValidi
    ? testoValori(calcolaTotaliAlimenti([{ ...selezionato, grammi: numeroGrammi }]))
    : '';

  const focalizzaRicerca = () => {
    requestAnimationFrame(() => ricercaRef.current?.querySelector('input')?.focus());
  };

  useEffect(() => { focalizzaRicerca(); }, []);
  useEffect(() => {
    if (!selezionato) return;
    const campo = document.querySelector('[data-grammi-popup-piu="1"]');
    if (!campo) return;
    campo.focus();
    campo.select();
    try { campo.setSelectionRange(0, campo.value.length); } catch { /* selezione non disponibile */ }
  }, [selezionato]);
  useEffect(() => {
    const lista = aggiuntiRef.current;
    if (lista) lista.scrollTop = lista.scrollHeight;
  }, [alimentiPasto.length]);

  const scegli = (alimento) => {
    if (!manuale) {
      onAggiungi(alimento, 100);
      setRicerca('');
      setRicercaAttiva(false);
      focalizzaRicerca();
      return;
    }
    setSelezionato(alimento);
    setGrammi(alimento.classeDose === 'DOSE_FIX' && Number(alimento.doseGrammi) > 0 ? String(alimento.doseGrammi) : '100');
  };

  const confermaManuale = () => {
    if (!selezionato || !grammiValidi) return;
    onAggiungi(selezionato, numeroGrammi);
    setSelezionato(null);
    setGrammi('100');
    setRicerca('');
    setRicercaAttiva(false);
    focalizzaRicerca();
  };

  // Web/barcode: stesso flusso della ricerca. MANUALE va alla
  // grammatura + OK, AUTOMATICO entra subito in lista. Ritorna
  // stringa errore per il pannello di conferma, '' se riuscito.
  const usaEsterno = (alimento, salva) => {
    const esito = onUsaEsterno(alimento, salva);
    if (typeof esito === 'string') return esito;
    setCodiceAperto(false);
    setRicerca('');
    setRicercaAttiva(false);
    if (manuale) {
      setSelezionato(esito);
      setGrammi(esito.classeDose === 'DOSE_FIX' && Number(esito.doseGrammi) > 0 ? String(esito.doseGrammi) : '100');
    } else {
      onAggiungi(esito, 100);
      focalizzaRicerca();
    }
    return '';
  };

  return (
    <div
      ref={sfondoRef}
      role="dialog"
      aria-modal="true"
      data-popup-centrale="1"
      aria-label={`Aggiungi a ${titoloPasto}`}
      onKeyDown={(e) => { if (e.key === 'Escape') onAnnulla(); }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '100dvh',
        zIndex: 300,
        background: 'rgba(0,0,0,.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'calc(var(--spazio-barra-superiore) + 126px) 14px calc(12px + env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        overscrollBehavior: 'none',
      }}
    >
      <div
        style={{
          background: GRADIENTE_ARGENTO,
          backgroundColor: '#fff',
          borderRadius: 16,
          padding: '14px 14px 12px',
          maxWidth: 390,
          width: '100%',
          height: 'auto',
          maxHeight: '100%',
          boxSizing: 'border-box',
          boxShadow: '0 12px 32px rgba(0,0,0,.32)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'relative', textAlign: 'center', marginBottom: 10, flexShrink: 0 }}>
          <div className="popup-centrale-titolo" style={{ fontSize: 16 }}>Aggiungi a {titoloPasto}</div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: BORDEAUX, marginTop: 2 }}>
            {manuale ? 'MANUALE' : 'AUTOMATICO'}
          </div>
          <TastoX
            variante="chiusura"
            aria-label="Annulla aggiungi alimento"
            onClick={onAnnulla}
            style={{ position: 'absolute', right: 0, top: 0, padding: 2 }}
          />
        </div>

        <div
          ref={ricercaRef}
          style={{ display: 'flex', flexShrink: 0 }}
          onPointerDownCapture={(e) => {
            // Tocco utente sul campo: focus ricerca, Aggiunti via.
            // Tocco sulla x svuota: ricerca annullata, Aggiunti
            // ricompaiono appena il testo si svuota. Icona barcode
            // esclusa: la governa codiceAperto, chiudendo lo
            // scanner la lista ricompare.
            if (e.target.closest('input')) setRicercaAttiva(true);
            else if (e.target.closest('button')?.getAttribute('aria-label') === 'Svuota ricerca') setRicercaAttiva(false);
          }}
          onBlurCapture={(e) => {
            if (e.target.closest('input') && !ricerca.trim()) setRicercaAttiva(false);
          }}
        >
          <CampoRicerca
            conCodiceABarre
            placeholder="Cerca alimento…"
            valore={ricerca}
            onCambia={(testo) => {
              setRicerca(testo);
              setSelezionato(null);
              if (testo.trim()) setRicercaAttiva(true);
            }}
            ariaLabel={`Cerca alimento da aggiungere a ${titoloPasto}`}
          >
            <IconaCodiceABarre
              label={`Codice a barre ${titoloPasto}`}
              ariaExpanded={codiceAperto}
              onClick={() => {
                if (codiceAperto) setRicercaAttiva(false);
                setCodiceAperto(!codiceAperto);
                setSelezionato(null);
              }}
            />
          </CampoRicerca>
        </div>

        <div
          data-lista-suggerimenti-popup="1"
          style={{
            flex: selezionato ? '0 0 auto' : '0 1 auto',
            minHeight: 0,
            overflowY: selezionato ? 'visible' : 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            marginTop: 8,
            paddingRight: 2,
            boxSizing: 'border-box',
          }}
        >
          {selezionato ? (
            <div style={{ flexShrink: 0, background: '#fff', border: `1px solid ${BORDO}`, borderRadius: 8, padding: '8px 9px', boxSizing: 'border-box' }}>
              <strong style={{ display: 'block', fontSize: 13, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selezionato.nome}
              </strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <CampoGrammi
                    data-grammi-popup-piu="1"
                    altezza={31}
                    value={grammi}
                    onFocus={selezionaGrammatura}
                    onClick={selezionaGrammatura}
                    onChange={(e) => setGrammi(pulisciNumeroNonNegativo(e.target.value))}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); confermaManuale(); } }}
                    inputMode="decimal"
                    aria-label={`Grammi ${selezionato.nome}`}
                    style={{ width: 58, flex: '0 0 58px', fontSize: 13 }}
                  />
                  <span style={{ fontSize: 11, color: '#000' }}>g</span>
                </span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 10.5, color: '#000', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {valoriSelezionato}
                </span>
                <button
                  type="button"
                  onClick={confermaManuale}
                  disabled={!grammiValidi}
                  style={{
                    height: 31,
                    minWidth: 58,
                    borderRadius: 'var(--radius-tasto)',
                    border: '1px solid #fff',
                    background: GRADIENTE_BORDEAUX,
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: grammiValidi ? 'pointer' : 'default',
                    opacity: grammiValidi ? 1 : 0.45,
                    padding: '2px 12px',
                    boxSizing: 'border-box',
                  }}
                >
                  OK
                </button>
              </div>
            </div>
          ) : codiceAperto ? (
            <CodiceABarre
              aperto={codiceAperto}
              setAperto={(aperto) => {
                setCodiceAperto(aperto);
                if (!aperto) setRicercaAttiva(false);
              }}
              onUsa={usaEsterno}
            />
          ) : (
            <>
              {ricerca.trim() ? suggerimenti.map(({ alimento: a, motivo }) => (
                <SuggerimentoAlimento
                  key={a.nome}
                  nome={a.nome}
                  motivo={motivo}
                  valori={testoValoriAlimento(a)}
                  onClick={() => scegli(a)}
                />
              )) : (
                <div style={{ fontSize: 12, color: '#555', textAlign: 'center', padding: '6px 8px 2px' }}>
                  Scrivi il nome dell’alimento: i suggerimenti compaiono mentre scrivi.
                </div>
              )}
              {ricerca.trim() && !suggerimenti.length && (
                <div style={{ fontSize: 12, color: '#555', textAlign: 'center', padding: '6px 8px 2px' }}>
                  Nessun alimento trovato.
                </div>
              )}
              {ricerca.trim() && <CercaSulWeb ricerca={ricerca.trim()} onUsa={usaEsterno} />}
            </>
          )}
        </div>

        {mostraAggiunti && (
        <div style={{ flex: '0 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', marginTop: 10 }}>
          <strong style={{ display: 'block', fontSize: 12.5, color: BORDEAUX, marginBottom: 5, flexShrink: 0 }}>
            Aggiunti a {titoloPasto}
          </strong>
          <div
            ref={aggiuntiRef}
            data-lista-aggiunti-popup="1"
            style={{
              flex: '0 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              paddingRight: 2,
              boxSizing: 'border-box',
            }}
          >
            {alimentiPasto.length ? alimentiPasto.map((alimento, i) => {
              const idAlimento = alimento.id || idStabileAlimento(alimento);
              const confermaElimina = confermaEliminaId === idAlimento;
              return (
                <div
                  key={idAlimento || `${alimento.nome}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 13,
                    lineHeight: 1.15,
                    padding: '4px 6px',
                    ...stileFondoAlimento,
                    color: '#000',
                    border: `1px solid ${alimento.fissato ? BORDEAUX : 'transparent'}`,
                    borderRadius: 6,
                    boxSizing: 'border-box',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>
                      {alimento.nome}
                    </span>
                    {alimento.fissato && (
                      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: BORDEAUX }}>FIX · fissato a mano</span>
                    )}
                  </span>
                  <span style={{ fontSize: 9, color: alimento.fissato ? BORDEAUX : '#000', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {testoValori(calcolaTotaliAlimenti([alimento]))}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {testoCampoNumero(alimento.grammi)} g
                  </span>
                  {confermaElimina ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Elimina ${alimento.nome}`}
                        onClick={() => { setConfermaEliminaId(null); onElimina(idAlimento); }}
                        style={{
                          height: 26, flexShrink: 0, borderRadius: 'var(--radius-tasto)',
                          border: '1px solid #fff', background: GRADIENTE_BORDEAUX, color: '#fff',
                          fontSize: 11, fontWeight: 800, cursor: 'pointer', padding: '0 9px', boxSizing: 'border-box',
                        }}
                      >
                        Elimina
                      </button>
                      <button
                        type="button"
                        aria-label={`Annulla eliminazione ${alimento.nome}`}
                        onClick={() => setConfermaEliminaId(null)}
                        style={{
                          height: 26, flexShrink: 0, borderRadius: 'var(--radius-tasto)',
                          border: `1px solid ${BORDEAUX}`, background: '#fff', color: '#000',
                          fontSize: 11, fontWeight: 800, cursor: 'pointer', padding: '0 9px', boxSizing: 'border-box',
                        }}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={alimento.fissato ? `Sblocca FIX ${alimento.nome}` : `Fissa FIX ${alimento.nome}`}
                        aria-pressed={!!alimento.fissato}
                        onClick={() => onCommutaFix(idAlimento)}
                        style={{
                          height: 26, flexShrink: 0, borderRadius: 'var(--radius-tasto)',
                          border: `1px solid ${alimento.fissato ? '#fff' : BORDO}`,
                          background: alimento.fissato ? GRADIENTE_BORDEAUX : '#fff',
                          color: alimento.fissato ? '#fff' : '#000',
                          fontSize: 11, fontWeight: 800, cursor: 'pointer', padding: '0 9px', boxSizing: 'border-box',
                        }}
                      >
                        FIX
                      </button>
                      <TastoX
                        aria-label={`Elimina ${alimento.nome}`}
                        onClick={() => setConfermaEliminaId(idAlimento)}
                        style={{ flexShrink: 0, padding: 2 }}
                      />
                    </>
                  )}
                </div>
              );
            }) : (
              <div style={{ fontSize: 12, color: '#555', padding: '2px' }}>Nessun alimento in questo pasto.</div>
            )}
          </div>
        </div>
        )}

        <button
          type="button"
          className="popup-centrale-annulla"
          onClick={onConferma}
          style={{
            width: '100%',
            height: 46,
            minHeight: 46,
            maxHeight: 46,
            flex: '0 0 46px',
            marginTop: 10,
            padding: '0 8px',
            boxSizing: 'border-box',
          }}
        >
          Fatto · Chiudi
        </button>
      </div>
    </div>
  );
}
