'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  appuntamentiAttiviCalendario, appuntamentiCalendario, celleMese, clientiCalendario, dataIsoValida,
  isoDaData, oraValida, ORARI_MEZZORA, promemoriaGiaInviato,
  nomeCalendarioValido, ombreCalendario, suggerimentiClientiCalendario, spostaMese,
} from '../lib/calendario-coach';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { useSwipeMese } from '../lib/swipe-mese-calendario';

const CHIAVE_VISTA_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-vista';
// Vista del calendario in memoria di modulo: a tendina chiusa il
// contenuto si smonta (Tendina leggera), ma mese, giorno, riga di
// aggiunta ed elenco utenti restano quelli di prima alla
// riapertura, come quando il componente restava montato. Al
// ricaricamento pagina vale la vista salvata per il pull-refresh.
let vistaCalendarioInMemoria = null;
const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];
const nomeCliente = (c) => c?.nome || c?.email || 'Cliente';
const titoloGiorno = (iso) => {
  const [a, m, g] = iso.split('-').map(Number);
  const testo = new Date(a, m - 1, g).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return testo.charAt(0).toUpperCase() + testo.slice(1);
};

// Tasto orario (nuovo appuntamento e appuntamenti già fissati):
// lo scroll avviene direttamente sul tasto (dito o rotella mouse),
// senza tendina/rotella separata. Ogni scatto cambia l'orario di
// 30 minuti; preset nuovo appuntamento 09:00.
function TastoOrarioScroll({ valore, onCambia, disabilitato, etichetta, stile, testo }) {
  const tastoRef = useRef(null);
  const statoRef = useRef(null);
  const toccoYRef = useRef(null);
  const accumuloRuotaRef = useRef(0);
  statoRef.current = { valore, onCambia, disabilitato };

  useEffect(() => {
    const el = tastoRef.current;
    if (!el) return undefined;
    const cambia = (delta) => {
      const stato = statoRef.current;
      if (!stato || stato.disabilitato || !delta) return;
      const indice = ORARI_MEZZORA.indexOf(stato.valore);
      const attuale = indice >= 0 ? indice : ORARI_MEZZORA.indexOf('09:00');
      const nuovo = Math.min(ORARI_MEZZORA.length - 1, Math.max(0, attuale + delta));
      if (nuovo !== attuale) stato.onCambia(ORARI_MEZZORA[nuovo]);
    };
    const suRuota = (e) => {
      e.preventDefault();
      accumuloRuotaRef.current += e.deltaY;
      if (Math.abs(accumuloRuotaRef.current) >= 40) {
        cambia(accumuloRuotaRef.current > 0 ? 1 : -1);
        accumuloRuotaRef.current = 0;
      }
    };
    const suTocco = (e) => {
      const t = e.touches?.[0];
      if (!t || toccoYRef.current === null) return;
      e.preventDefault();
      const dy = toccoYRef.current - t.clientY; // dito in su = orario avanti
      if (Math.abs(dy) >= 18) {
        cambia(dy > 0 ? 1 : -1);
        toccoYRef.current = t.clientY;
      }
    };
    el.addEventListener('wheel', suRuota, { passive: false });
    el.addEventListener('touchmove', suTocco, { passive: false });
    return () => {
      el.removeEventListener('wheel', suRuota);
      el.removeEventListener('touchmove', suTocco);
    };
  }, []);

  const cambiaTastiera = (delta) => {
    if (disabilitato) return;
    const indice = ORARI_MEZZORA.indexOf(valore);
    const attuale = indice >= 0 ? indice : ORARI_MEZZORA.indexOf('09:00');
    const nuovo = Math.min(ORARI_MEZZORA.length - 1, Math.max(0, attuale + delta));
    if (nuovo !== attuale) onCambia(ORARI_MEZZORA[nuovo]);
  };

  return (
    <button
      ref={tastoRef}
      type="button"
      aria-label={etichetta || "Orario check, scorri sul tasto per cambiarlo a intervalli di 30 minuti"}
      title="Scorri sul tasto per cambiare orario"
      data-no-pull-refresh
      disabled={disabilitato}
      onTouchStart={(e) => { toccoYRef.current = e.touches?.[0]?.clientY ?? null; }}
      onTouchEnd={() => { toccoYRef.current = null; }}
      onTouchCancel={() => { toccoYRef.current = null; }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); cambiaTastiera(1); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); cambiaTastiera(-1); }
      }}
      style={{ height: 28, minHeight: 28, minWidth: 58, background: '#fff', border: '1px solid #b4b4b4', borderRadius: 6, cursor: 'ns-resize', color: '#4d0000', fontSize: 13, fontWeight: 800, padding: '2px 6px', lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', ...stile }}
    >{testo || valore}</button>
  );
}

// Calendario appuntamenti sotto la barra COACH: swipe dito mese-mese,
// click data -> elenco del giorno (orario a sinistra). Sugli
// appuntamenti già segnati: scroll direttamente sul tasto orario
// come nella barra di aggiunta, 30 minuti per scatto (modifica
// diretta salvata dopo 5 secondi dall'ultimo cambio, così il
// cliente switcha posizione solo dopo quell'attesa); a destra tasto calendario
// con cerchietto = pop-up cambia data (con elenco appuntamenti del
// giorno scelto, orario a sinistra) e tasto X = piccolo pop-up di
// rimozione sul posto, ancorato alla X stessa, senza rigo sotto e
// senza spostare il layout. Il pop-up è in posizione fissa, così
// va oltre il riquadro del calendario senza essere tagliato dai
// bordi o coperto dal contenuto sotto; se sotto la X non c'è
// spazio sufficiente si apre verso l'alto. Nuovo appuntamento: nessuna selezione
// giorno sotto, il cliente viene aggiunto nel giorno selezionato
// sopra; ricerca nome, orario preset 09:00 e tasto + stretto
// affiancati, carattere piccolo, scroll orari 30 minuti
// direttamente sul tasto orario, in cima agli appuntamenti del
// giorno; tasto tre lineette a sinistra della ricerca apre
// l'elenco di tutti i registrati attivi e disattivati, e anche
// la ricerca per nome copre attivi e disattivati. Cambio mese
// con effetto slide sia swipe sia tasti laterali. Con programmazione aggiunta,
// modifica ed eliminazione scrivono prossimoCheck sulla scheda più
// recente (sync scheda/editor/promemoria); senza programmazione
// l'appuntamento resta solo nel calendario, nessuna scheda viene
// creata. Se il promemoria di quel check è già stato inviato,
// compare l'avviso solo-coach: nessun messaggio automatico di
// correzione, avvisa lui il cliente in chat. Un nome inserito a
// mano si può associare manualmente a un cliente dell'elenco:
// click sull'icona omino con + all'estrema destra della barra
// nome apre solo la barra di ricerca del cliente da associare
// (suggerimenti mentre scrive, nessuna lista completa); con
// scheda si sincronizza sul Prossimo check, senza scheda resta
// solo nel calendario sotto quel cliente. Il pull-refresh lascia
// il calendario aperto sullo stesso mese e giorno selezionato.
// Passate data e ora, l'appuntamento diventa ombra storico
// sbiadita su quella data (prossimo check intatto); futuri
// normali con nome nero. Riquadri omogenei:
// celle giorno (vuote incluse) identiche, riga aggiunta e righe
// appuntamento su colonne fisse (orario/nome/azioni), così la
// lunghezza del nome non cambia larghezza o altezza dei riquadri.
export default function CalendarioCoach({
  clienti, schede, appuntamentiSenzaScheda = [], storicoAppuntamenti = [], ombreCancellate = [], promemoriaInviati = [], onSalvaCheck, onAssociaCheck, onEliminaOmbra,
}) {
  const oggi = new Date();
  const [meseVista, setMeseVista] = useState(() => vistaCalendarioInMemoria?.meseVista || { anno: oggi.getFullYear(), mese: oggi.getMonth() });
  const [giornoSel, setGiornoSel] = useState(() => vistaCalendarioInMemoria?.giornoSel || isoDaData(oggi));
  const [menuClienteId, setMenuClienteId] = useState(null);
  const [confermaEliminaId, setConfermaEliminaId] = useState(null);
  const [confermaEliminaOmbraId, setConfermaEliminaOmbraId] = useState(null);
  const [posizioneConfermaElimina, setPosizioneConfermaElimina] = useState(null); // { left, top/bottom, sopra } pop-up rimozione oltre il riquadro
  const [oraLocale, setOraLocale] = useState({}); // orario fissato scelto dal pop-up
  const [popupOra, setPopupOra] = useState(null); // { id, left, top/bottom } pop-up orario sul posto
  const [popupData, setPopupData] = useState(null); // { appuntamento, meseVista, dataSel, dataPronta }
  useBloccoScrollPopupCentrale(Boolean(popupData));
  const [associa, setAssocia] = useState(null); // { id, testo, confermaId } nome manuale -> cliente elenco
  const [aggiunta, setAggiunta] = useState(() => vistaCalendarioInMemoria?.aggiunta || { clienteId: '', nomeManuale: '', testo: '', ora: '09:00' });
  const [elencoAperto, setElencoAperto] = useState(() => Boolean(vistaCalendarioInMemoria?.elencoAperto)); // tasto tre lineette: tutti gli utenti registrati attivi e disattivati
  const [slideMese, setSlideMese] = useState(0); // direzione effetto slide cambio mese
  const [slideMesePopup, setSlideMesePopup] = useState(0);
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState(false);
  const [adesso, setAdesso] = useState(() => new Date()); // per il nome grigio degli appuntamenti passati
  useChiusuraClickFuori(() => { setPopupOra(null); setConfermaEliminaId(null); setConfermaEliminaOmbraId(null); setPosizioneConfermaElimina(null); setMenuClienteId(null); setAssocia(null); });
  useEffect(() => {
    vistaCalendarioInMemoria = { meseVista, giornoSel, aggiunta, elencoAperto };
  }, [meseVista, giornoSel, aggiunta, elencoAperto]);
  useEffect(() => {
    const timer = setInterval(() => setAdesso(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  // Pop-up rimozione in posizione fissa: se la pagina scorre o la
  // finestra cambia dimensione, si chiude invece di restare
  // staccato dalla X a cui era ancorato.
  useEffect(() => {
    if (!confermaEliminaId) return undefined;
    const chiudi = () => { setConfermaEliminaId(null); setPosizioneConfermaElimina(null); };
    window.addEventListener('resize', chiudi);
    return () => {
      window.removeEventListener('resize', chiudi);
    };
  }, [confermaEliminaId]);
  const grigliaMeseRef = useRef(null);
  const meseAnimRef = useRef(null);
  const ruotaXRef = useRef({ accumulo: 0, ultimo: 0 });
  const toccoGiornoPopupRef = useRef(null); // { iso, x, y } inizio tap giorno Cambia data
  const clickGiornoPopupGestitoRef = useRef({ iso: '', fino: 0 }); // pointerup già gestito: click sintetico da ignorare
  const oraTimerRef = useRef(new Map());
  const oraInAttesaRef = useRef(new Map());
  const oraSalvataggioRef = useRef(new Set());
  useEffect(() => () => { oraTimerRef.current.forEach((timer) => clearTimeout(timer)); }, []);

  // Pull-refresh con calendario aperto: prima del reload salviamo
  // mese visualizzato e giorno selezionato; al rientro li
  // ripristiniamo una sola volta. La scadenza breve evita che una
  // vista vecchia ricompaia a un'apertura manuale successiva.
  useEffect(() => {
    try {
      const grezza = window.sessionStorage.getItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);
      window.sessionStorage.removeItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);
      const vista = JSON.parse(grezza || 'null');
      const eta = Date.now() - Number(vista?.salvataIl);
      if (
        Number.isInteger(vista?.anno) && vista.anno >= 2000 && vista.anno <= 2100
        && Number.isInteger(vista?.mese) && vista.mese >= 0 && vista.mese <= 11
        && dataIsoValida(vista?.giorno)
        && eta >= 0 && eta <= 30 * 60 * 1000
      ) {
        setMeseVista({ anno: vista.anno, mese: vista.mese });
        setGiornoSel(vista.giorno);
      }
    } catch (e) {}
  }, []);
  useEffect(() => {
    const salvaVista = () => {
      try {
        window.sessionStorage.setItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH, JSON.stringify({
          anno: meseVista.anno,
          mese: meseVista.mese,
          giorno: giornoSel,
          salvataIl: Date.now(),
        }));
      } catch (e) {}
    };
    window.addEventListener('prima-pull-refresh', salvaVista);
    return () => window.removeEventListener('prima-pull-refresh', salvaVista);
  }, [meseVista, giornoSel]);

  const appuntamentiTutti = useMemo(
    () => appuntamentiCalendario(clienti, schede, appuntamentiSenzaScheda),
    [clienti, schede, appuntamentiSenzaScheda],
  );
  // Passati data+orario: solo ombra storico, fuori da attivi/
  // conteggi/pallini. Prossimo check sulla scheda intatto.
  const appuntamenti = useMemo(
    () => appuntamentiAttiviCalendario(appuntamentiTutti, adesso),
    [appuntamentiTutti, adesso],
  );
  const perGiorno = useMemo(() => {
    const mappa = new Map();
    appuntamenti.forEach((a) => mappa.set(a.data, [...(mappa.get(a.data) || []), a]));
    return mappa;
  }, [appuntamenti]);
  // Ombre storico vecchi appuntamenti sostituiti: solo visuali,
  // mai in perGiorno (conteggi/pallini solo attivi).
  const ombre = useMemo(
    () => ombreCalendario(clienti, appuntamentiTutti, storicoAppuntamenti, ombreCancellate, adesso),
    [clienti, appuntamentiTutti, storicoAppuntamenti, ombreCancellate, adesso],
  );
  const ombrePerGiorno = useMemo(() => {
    const mappa = new Map();
    ombre.forEach((o) => mappa.set(o.data, [...(mappa.get(o.data) || []), o]));
    return mappa;
  }, [ombre]);
  const vociClienti = useMemo(
    () => clientiCalendario(clienti, schede, appuntamentiSenzaScheda),
    [clienti, schede, appuntamentiSenzaScheda],
  );
  const vocePerCliente = useMemo(
    () => new Map(vociClienti.map((voce) => [voce.cliente.id, voce])),
    [vociClienti],
  );
  // Suggerimenti man mano che scrive; dopo la scelta spariscono e
  // ricompaiono solo se modifica il testo (la scelta si azzera).
  const suggerimenti = useMemo(
    () => (aggiunta.clienteId || aggiunta.nomeManuale ? [] : suggerimentiClientiCalendario(vociClienti, aggiunta.testo)),
    [vociClienti, aggiunta.clienteId, aggiunta.nomeManuale, aggiunta.testo],
  );
  const nomeManuale = nomeCalendarioValido(aggiunta.testo);
  // Associazione: al click sull'icona omino si apre solo la barra
  // di ricerca; i suggerimenti compaiono mentre scrive (clienti
  // registrati attivi e disattivati, mai righe manuali, in attesa
  // o cestinate), nessuna lista completa.
  const suggerimentiAssocia = useMemo(() => {
    if (!associa || associa.confermaId || !associa.testo.trim()) return [];
    const registrati = vociClienti.filter((voce) => !voce.manuale);
    return suggerimentiClientiCalendario(registrati, associa.testo);
  }, [vociClienti, associa]);
  const delGiorno = perGiorno.get(giornoSel) || [];
  const ombreDelGiorno = ombrePerGiorno.get(giornoSel) || [];
  // Elenco tasto tre lineette: tutti gli utenti registrati, attivi
  // e disattivati (mai righe manuali non registrate).
  const elencoAttivi = vociClienti.filter((voce) => !voce.manuale && voce.cliente.stato === 'approved');
  const elencoDisattivati = vociClienti.filter((voce) => !voce.manuale && voce.cliente.stato === 'disabled');
  const celle = celleMese(meseVista.anno, meseVista.mese);
  const oggiIso = isoDaData(oggi);

  const cambiaMese = (delta) => {
    setSlideMese(delta);
    // Animazione senza ricreare la griglia: il touchpad continua
    // a funzionare swipe dopo swipe senza ricliccare.
    meseAnimRef.current?.animate?.([
      { transform: `translateX(${delta > 0 ? 48 : -48}px)`, opacity: 0.35 },
      { transform: 'translateX(0)', opacity: 1 },
    ], { duration: 260, easing: 'ease' });
    setMeseVista((v) => spostaMese(v.anno, v.mese, delta));
    setMenuClienteId(null); setConfermaEliminaId(null); setAssocia(null);
  };

  // Swipe dito mese-mese unico (lib/swipe-mese-calendario):
  // griglia segue il dito, un gesto = un mese, verticale libero,
  // click data sotto il dito ignorato. Stesso gesto nel pop-up
  // cambia data; ruota touchpad solo qui sotto (già sua).
  const swipeMese = useSwipeMese(cambiaMese);
  const spostaPopupMese = (delta) => {
    setSlideMesePopup(delta);
    setPopupData((v) => (v ? { ...v, meseVista: spostaMese(v.meseVista.anno, v.meseVista.mese, delta), dataPronta: '' } : v));
  };
  const swipeMesePopup = useSwipeMese(spostaPopupMese);

  // PC touchpad  // PC touchpad due dita destra/sinistra sulla griglia mese:
  // sinistra = mese successivo, destra = precedente, come swipe
  // telefono. Solo gesto orizzontale netto, scroll verticale libero.
  useEffect(() => {
    const el = grigliaMeseRef.current;
    if (!el) return undefined;
    const suRuota = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const adesso = Date.now();
      // Nessun timer tra swipe e swipe: solo soglia del gesto.
      if (adesso - ruotaXRef.current.ultimo > 250) ruotaXRef.current.accumulo = 0;
      ruotaXRef.current.ultimo = adesso;
      ruotaXRef.current.accumulo += e.deltaX;
      if (Math.abs(ruotaXRef.current.accumulo) >= 120) {
        cambiaMese(ruotaXRef.current.accumulo > 0 ? 1 : -1);
        ruotaXRef.current = { accumulo: 0, ultimo: adesso };
      }
    };
    el.addEventListener('wheel', suRuota, { passive: false });
    return () => el.removeEventListener('wheel', suRuota);
  });

  const salva = async (voce, data, ora, dopo) => {
    if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return false; }
    if (!dataIsoValida(data)) { setErrore('Scegli una data valida.'); return false; }
    if (!oraValida(ora)) { setErrore("Scegli anche l'orario."); return false; }
    setErrore(''); setSalvataggio(true);
    let ok = false;
    try {
      ok = await onSalvaCheck(voce, { data, ora });
    } catch (e) {
      ok = false;
    } finally {
      // Mai giorni disabilitati per sempre: anche se il salvataggio
      // lancia un errore, lo stato si sblocca e si può riprovare.
      setSalvataggio(false);
    }
    if (!ok) {
      // Errore visibile anche dentro il pop-up Cambia data: il
      // messaggio del pannello resta dietro l'overlay centrale e
      // senza questo avviso i tocchi ripetuti sembrano inerti.
      setErrore('Errore: appuntamento non salvato. Controlla la connessione e tocca di nuovo il giorno.');
    }
    if (ok) {
      setGiornoSel(data);
      setMeseVista({ anno: Number(data.slice(0, 4)), mese: Number(data.slice(5, 7)) - 1 });
      if (dopo) dopo();
    }
    return ok;
  };

  // Scroll orario appuntamento fissato uguale alla barra di
  // aggiunta: il tasto mostra subito il nuovo orario e il
  // salvataggio (con lo switch del cliente nella lista) parte
  // dopo 5 secondi dall'ultimo cambio, in coda se un
  // salvataggio precedente è ancora in corso.
  const eseguiSalvaOra = async (id) => {
    if (oraSalvataggioRef.current.has(id)) return;
    const inAttesa = oraInAttesaRef.current.get(id);
    if (!inAttesa) return;
    oraInAttesaRef.current.delete(id);
    oraSalvataggioRef.current.add(id);
    const ok = await salva(inAttesa.appuntamento, inAttesa.appuntamento.data, inAttesa.ora);
    oraSalvataggioRef.current.delete(id);
    if (oraInAttesaRef.current.has(id)) { eseguiSalvaOra(id); return; }
    setOraLocale((v) => {
      if (!(id in v)) return v;
      const copia = { ...v };
      delete copia[id];
      return copia;
    });
    return ok;
  };
  const cambiaOraFissata = (appuntamento, ora) => {
    const id = appuntamento.cliente.id;
    setOraLocale((v) => ({ ...v, [id]: ora }));
    oraInAttesaRef.current.set(id, { appuntamento, ora });
    eseguiSalvaOra(id);
    setConfermaEliminaId(null); setErrore('');
  };
  const annullaOraInAttesa = (id) => {
    clearTimeout(oraTimerRef.current.get(id));
    oraTimerRef.current.delete(id);
    oraInAttesaRef.current.delete(id);
    setOraLocale((v) => {
      if (!(id in v)) return v;
      const copia = { ...v };
      delete copia[id];
      return copia;
    });
  };
  const completaOraInAttesa = async (appuntamento) => {
    const id = appuntamento.cliente.id;
    clearTimeout(oraTimerRef.current.get(id));
    oraTimerRef.current.delete(id);
    if (oraInAttesaRef.current.has(id) || oraSalvataggioRef.current.has(id)) await eseguiSalvaOra(id);
    return oraLocale[id] || appuntamento.ora || '';
  };

  const elimina = async (appuntamento) => {
    annullaOraInAttesa(appuntamento.cliente.id);
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(appuntamento, { data: '', ora: '' });
    setSalvataggio(false);
    if (ok) { setConfermaEliminaId(null); setMenuClienteId(null); }
  };

  // X sull'ombra: elimina solo la riga storico, conferma sul
  // posto come per gli appuntamenti; attivo/prossimo check intatti.
  const eliminaOmbra = async (ombra) => {
    if (!onEliminaOmbra) return;
    setErrore(''); setSalvataggio(true);
    const ok = await onEliminaOmbra(ombra);
    setSalvataggio(false);
    if (ok) setConfermaEliminaOmbraId(null);
    else setErrore('Errore: ombra non eliminata. Controlla la connessione e riprova.');
  };

  // Associazione manuale nome inserito -> cliente dell'elenco:
  // se quel cliente ha già un check diverso, prima conferma sul
  // posto (il suo check verrebbe sostituito da questo appuntamento).
  const associaCliente = async (appuntamento, voce) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onAssociaCheck(appuntamento, voce);
    setSalvataggio(false);
    if (ok) { setAssocia(null); setMenuClienteId(null); }
  };
  const scegliAssociazione = (appuntamento, voce) => {
    const checkDiverso = dataIsoValida(voce.data)
      && (voce.data !== appuntamento.data || (voce.ora || '') !== (appuntamento.ora || ''));
    if (checkDiverso) setAssocia({ ...associa, confermaId: voce.cliente.id });
    else associaCliente(appuntamento, voce);
  };

  // Ricerca cliente nel calendario: carattere, padding e altezza
  // ridotti; orario e tasto + affiancati con la stessa altezza.
  const stileInput = { fontSize: 13, color: '#000', minWidth: 0, outline: 'none', flex: 'none' };
  // Riquadri omogenei, grandezza attuale: celle giorno identiche
  // (vuote incluse), righe su colonne fisse così orari, nomi e
  // azioni hanno sempre la stessa dimensione tra loro.
  const stileCellaGiorno = { width: '100%', height: 40, minHeight: 40, maxHeight: 40, boxSizing: 'border-box', borderRadius: 8 };
  const stileCellaVuota = { ...stileCellaGiorno, background: '#f2f2f2', border: '1px solid #e3e3e3' };
  const stileRigaAggiunta = { display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) 58px 36px', gap: 5, alignItems: 'center', width: '100%', height: 32, minHeight: 32, maxHeight: 32, boxSizing: 'border-box' };
  const stileRigaAppuntamento = { display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr) 36px 36px', gap: 5, alignItems: 'stretch', height: 36 };
  const stileRiquadroRiga = { height: 36, minHeight: 36, maxHeight: 36, boxSizing: 'border-box', borderRadius: 8 };
  const stileVoceElenco = { width: '100%', height: 48, minHeight: 48, maxHeight: 48, boxSizing: 'border-box', textAlign: 'left', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000', overflow: 'hidden' };
  const stileTestoVoce = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

  return (
    // Pull-to-refresh attivo su tutta la zona calendario: restano
    // esclusi solo i controlli con gesto verticale proprio (tasti
    // orario), gli elenchi interni scorrevoli e il pop-up cambia
    // data, che portano data-no-pull-refresh. Lo swipe mese-mese
    // è orizzontale (touchAction pan-y) e non attiva il refresh.
    <div className="card calendario-coach">
      <div ref={grigliaMeseRef} style={{ overflow: 'hidden' }}>
      <div ref={meseAnimRef}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button type="button" className="btn secondario" aria-label="Mese precedente" onClick={() => cambiaMese(-1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>‹</button>
        <strong style={{ color: '#4d0000', fontSize: 15 }}>{MESI[meseVista.mese]} {meseVista.anno}</strong>
        <button type="button" className="btn secondario" aria-label="Mese successivo" onClick={() => cambiaMese(1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>›</button>
      </div>
      <div
        {...swipeMese.gestoriSenzaRuota}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 3, marginTop: 8, touchAction: 'pan-y', ...swipeMese.stileSlide }}
      >
        {GIORNI.map((g) => (
          <div key={g} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666', padding: '2px 0' }}>{g}</div>
        ))}
        {celle.map((iso, i) => (iso === null ? <div key={`vuota-${i}`} aria-hidden="true" style={stileCellaVuota} /> : (
          <button
            key={iso}
            type="button"
            onClick={() => { if (swipeMese.clickBloccato()) return; setGiornoSel(iso); setMenuClienteId(null); setConfermaEliminaId(null); setAssocia(null); }}
            aria-label={titoloGiorno(iso)}
            aria-pressed={iso === giornoSel}
            style={{
              ...stileCellaGiorno, padding: '3px 0 2px', cursor: 'pointer',
              border: iso === giornoSel ? '2px solid #4d0000' : '1px solid #d8d8d8',
              background: iso === giornoSel ? GRADIENTE_BORDEAUX : iso === oggiIso ? '#e6e6e6' : '#fff',
              color: iso === giornoSel ? '#fff' : '#000',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, position: 'relative',
            }}
          >
            <span style={{ fontSize: 14, fontWeight: iso === oggiIso || iso === giornoSel ? 800 : 500, lineHeight: 1 }}>{Number(iso.slice(8, 10))}</span>
            {(perGiorno.get(iso) || []).length > 0 && <span aria-hidden="true" style={{ position: 'absolute', top: 2, right: 4, fontSize: 14, fontWeight: 400, lineHeight: 1, color: iso === giornoSel ? '#fff' : '#888' }}>{(perGiorno.get(iso) || []).length}</span>}
            <span aria-hidden="true" style={{ display: 'flex', gap: 2, minHeight: 5 }}>
              {Array.from({ length: (perGiorno.get(iso) || []).length === 0 ? 0 : (perGiorno.get(iso) || []).length <= 2 ? 1 : (perGiorno.get(iso) || []).length <= 4 ? 2 : (perGiorno.get(iso) || []).length <= 6 ? 3 : (perGiorno.get(iso) || []).length <= 8 ? 4 : 5 }).map((_, indicePallino) => (
                <span key={indicePallino} style={{ width: 5, height: 5, borderRadius: '50%', background: iso === giornoSel ? '#fff' : GRADIENTE_BORDEAUX }} />
              ))}
            </span>
            {(ombrePerGiorno.get(iso) || []).length > 0 && (
              <span aria-hidden="true" style={{ position: 'absolute', bottom: 1, left: 0, right: 0, textAlign: 'center', fontSize: 7, lineHeight: 1, color: iso === giornoSel ? 'rgba(255,255,255,.55)' : '#b08a8a' }}>ombra</span>
            )}
          </button>
        )))}
      </div>
      </div>
      </div>

      <h4 style={{ margin: '12px 0 6px', color: '#4d0000' }}>{titoloGiorno(giornoSel)}</h4>
      {(
        <div style={{ marginBottom: 6 }}>
          <div style={stileRigaAggiunta}>
            <button
              type="button"
              aria-label="Elenco clienti attivi e disattivati"
              aria-expanded={elencoAperto}
              disabled={salvataggio}
              onClick={() => setElencoAperto(!elencoAperto)}
              style={{ width: 36, minWidth: 36, maxWidth: 36, height: 32, minHeight: 32, maxHeight: 32, boxSizing: 'border-box', background: '#fff', border: '1px solid #b4b4b4', borderRadius: 6, cursor: 'pointer', color: '#4d0000', fontSize: 15, fontWeight: 800, lineHeight: 1, padding: 0 }}
            >☰</button>
            <input
              type="text"
              aria-label="Cliente"
              value={aggiunta.testo}
              onChange={(e) => setAggiunta({ ...aggiunta, testo: e.target.value, clienteId: '', nomeManuale: '' })}
              placeholder="Scrivi nome e cognome"
              autoComplete="off"
              className="no-zoom"
              style={{ ...stileInput, width: '100%', boxSizing: 'border-box', height: 32, minHeight: 32, maxHeight: 32, padding: '2px 6px', lineHeight: 1 }}
            />
            <TastoOrarioScroll
              stile={{ width: 58, minWidth: 58, maxWidth: 58, height: 32, minHeight: 32, maxHeight: 32, boxSizing: 'border-box', padding: '2px 6px' }}
              valore={aggiunta.ora}
              disabilitato={salvataggio}
              onCambia={(ora) => { setAggiunta((v) => ({ ...v, ora })); setErrore(''); }}
            />
            <button
              type="button"
              className="btn"
              aria-label="Aggiungi appuntamento"
              disabled={salvataggio}
              onClick={() => {
                const voce = aggiunta.nomeManuale
                  ? { cliente: { id: `calendario:${aggiunta.nomeManuale}`, nome: aggiunta.nomeManuale }, scheda: null, manuale: true, nomeManuale: aggiunta.nomeManuale }
                  : vocePerCliente.get(aggiunta.clienteId);
                if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return; }
                // Nessuna selezione giorno sotto: aggiunto nel
                // giorno selezionato sopra nel calendario.
                salva(voce, giornoSel, aggiunta.ora, () => setAggiunta({ clienteId: '', nomeManuale: '', testo: '', ora: '09:00' }));
              }}
              style={{ width: 36, minWidth: 36, maxWidth: 36, height: 32, minHeight: 32, maxHeight: 32, boxSizing: 'border-box', padding: 0, fontSize: 16, lineHeight: 1 }}
            >+</button>
          </div>
          {elencoAperto && (
            <div style={{ maxHeight: 260, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', marginTop: 5 }} data-no-pull-refresh>
              {[['Clienti attivi', elencoAttivi], ['Clienti disattivati', elencoDisattivati]].map(([titoloElenco, voci]) => (
                <div key={titoloElenco}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#4d0000', margin: '6px 0 4px' }}>{titoloElenco} ({voci.length})</div>
                  {voci.length === 0 && <p className="etichetta" style={{ margin: 0 }}>Nessuno.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {voci.map((voce) => (
                      <button
                        key={voce.cliente.id}
                        type="button"
                        disabled={salvataggio}
                        onClick={() => { setAggiunta({ ...aggiunta, clienteId: voce.cliente.id, nomeManuale: '', testo: nomeCliente(voce.cliente) }); setElencoAperto(false); setErrore(''); }}
                        style={{ ...stileVoceElenco, background: '#fff' }}
                      >
                        <span style={{ ...stileTestoVoce, fontSize: 13, fontWeight: 700 }}>{nomeCliente(voce.cliente)}</span>
                        <span style={{ ...stileTestoVoce, fontSize: 11, color: '#666', marginTop: 1 }}>
                          {voce.scheda ? 'Scheda presente · sincronizza Prossimo check' : 'Senza programmazione · solo calendario'}
                          {dataIsoValida(voce.data) ? ' · check già presente' : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {suggerimenti.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
              {suggerimenti.map((voce) => (
                <button
                  key={voce.cliente.id}
                  type="button"
                  onClick={() => { setAggiunta({ ...aggiunta, clienteId: voce.cliente.id, nomeManuale: '', testo: nomeCliente(voce.cliente) }); setElencoAperto(false); setErrore(''); }}
                  style={{ ...stileVoceElenco, background: '#fff' }}
                >
                  <span style={{ ...stileTestoVoce, fontSize: 13, fontWeight: 700 }}>{nomeCliente(voce.cliente)}</span>
                  <span style={{ ...stileTestoVoce, fontSize: 11, color: '#666', marginTop: 1 }}>
                    {voce.manuale ? 'Non registrato · solo calendario' : `${voce.cliente.stato === 'disabled' ? 'Disattivato' : 'Attivo'} · ${voce.scheda ? 'Scheda presente · sincronizza Prossimo check' : 'Senza programmazione · solo calendario'}`}
                    {dataIsoValida(voce.data) ? ' · check già presente' : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
          {nomeManuale && !aggiunta.clienteId && !aggiunta.nomeManuale && (
            <button
              type="button"
              onClick={() => { setAggiunta({ ...aggiunta, clienteId: '', nomeManuale, testo: nomeManuale }); setErrore(''); }}
              style={{ ...stileVoceElenco, background: '#e6e6e6', marginTop: 5 }}
            >
              <span style={{ ...stileTestoVoce, fontSize: 13, fontWeight: 700 }}>Inserisci “{nomeManuale}” solo nel calendario</span>
              <span style={{ ...stileTestoVoce, fontSize: 11, color: '#666', marginTop: 1 }}>Persona non presente o omonimo non registrato · se si registra con lo stesso nome e cognome, l’appuntamento si associa al suo profilo</span>
            </button>
          )}
        </div>
      )}
      {delGiorno.length === 0 && ombreDelGiorno.length === 0 && <p className="etichetta">Nessun appuntamento.</p>}
      {delGiorno.map((a) => {
        const interagendo = menuClienteId === a.cliente.id || a.cliente.id in oraLocale
          || confermaEliminaId === a.cliente.id || popupData?.appuntamento?.cliente?.id === a.cliente.id;
        // Appuntamento passato (data+ora): solo il carattere del
        // nome diventa grigio, sfondo e resto invariati. Senza
        // orario conta la fine della giornata.
        const oraEffettiva = oraLocale[a.cliente.id] || a.ora;
        const passato = new Date(`${a.data}T${oraEffettiva || '23:59'}:00`) < adesso;
        const coloreNome = passato ? '#555' : '#000';
        const logPromemoria = promemoriaInviati.find((r) => r && typeof r === 'object' && r.cliente_id === a.cliente.id && r.data_check === a.data);
        const invioPrevisto = new Date(`${a.data}T09:00:00`); invioPrevisto.setDate(invioPrevisto.getDate() - 1);
        const colorePallino = a.manuale ? null : logPromemoria?.push_inviata_at ? '#22c55e' : logPromemoria ? '#eab308' : adesso >= invioPrevisto ? '#dc2626' : null;
        return (
        <div key={a.cliente.id} style={{ marginBottom: 5 }}>
          <div style={stileRigaAppuntamento}>
            <div data-popup-sul-posto style={{ position: 'relative', width: 58, minWidth: 58, maxWidth: 58, height: 36 }}>
              <button
                type="button"
                aria-label={`Modifica orario ${nomeCliente(a.cliente)}`}
                aria-expanded={popupOra?.id === a.cliente.id}
                disabled={salvataggio}
                onClick={(e) => {
                  if (popupOra?.id === a.cliente.id) { setPopupOra(null); return; }
                  const r = e.currentTarget.getBoundingClientRect();
                  const sopra = r.bottom + 7 + 220 > window.innerHeight - 12 && r.top > 220;
                  setPopupOra(sopra
                    ? { id: a.cliente.id, left: r.left, bottom: window.innerHeight - r.top + 7 }
                    : { id: a.cliente.id, left: r.left, top: r.bottom + 7 });
                  setConfermaEliminaId(null); setErrore('');
                }}
                style={{ ...stileRiquadroRiga, background: '#e6e6e6', border: '1px solid #b4b4b4', padding: '0 6px', width: 58, minWidth: 58, maxWidth: 58, color: '#4d0000', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
              >{oraLocale[a.cliente.id] || a.ora || '--:--'}</button>
              {popupOra?.id === a.cliente.id && (
                <div style={{ position: 'absolute', left: 0, top: 'calc(100% + 7px)', zIndex: 1000, width: 92, maxHeight: 220, overflowY: 'auto', background: '#fff', border: '2px solid #4d0000', borderRadius: 10, padding: 4, boxSizing: 'border-box', boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>
                  {ORARI_MEZZORA.map((ora) => {
                    const scelta = (oraLocale[a.cliente.id] || a.ora) === ora;
                    return (
                      <button key={ora} type="button" onClick={() => { setPopupOra(null); cambiaOraFissata(a, ora); }}
                        style={{ display: 'block', width: '100%', height: 32, border: 'none', borderRadius: 7, background: scelta ? GRADIENTE_BORDEAUX : '#fff', color: scelta ? '#fff' : '#000', fontSize: 14, fontWeight: scelta ? 800 : 600, cursor: 'pointer' }}>{ora}</button>
                    );
                  })}
                </div>
              )}
            </div>
            {a.manuale ? (
              <div style={{ ...stileRiquadroRiga, minWidth: 0, display: 'flex', alignItems: 'center', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', padding: '0 4px 0 10px', color: '#000', overflow: 'hidden' }}>
                <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 700, color: coloreNome, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(a.cliente)}</span>
                <button
                  type="button"
                  data-popup-sul-posto
                  aria-label={`Associa cliente ${nomeCliente(a.cliente)}`}
                  aria-expanded={associa?.id === a.cliente.id}
                  disabled={salvataggio}
                  onClick={() => {
                    if (associa?.id === a.cliente.id) { setAssocia(null); setMenuClienteId(null); }
                    else { setMenuClienteId(a.cliente.id); setConfermaEliminaId(null); setAssocia({ id: a.cliente.id, testo: '', confermaId: '' }); setErrore(''); }
                  }}
                  style={{ flex: '0 0 auto', alignSelf: 'stretch', width: 34, minWidth: 34, maxWidth: 34, height: '100%', background: 'transparent', border: 'none', cursor: 'pointer', color: '#4d0000', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="9" cy="8" r="3.2" />
                    <path d="M3.5 19c.7-3.2 2.8-4.8 5.5-4.8s4.8 1.6 5.5 4.8" />
                    <path d="M18 3v6M15 6h6" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-popup-sul-posto
                onClick={() => { setMenuClienteId(menuClienteId === a.cliente.id ? null : a.cliente.id); setConfermaEliminaId(null); setAssocia(null); }}
                aria-expanded={menuClienteId === a.cliente.id}
                style={{ ...stileRiquadroRiga, width: '100%', minWidth: 0, display: 'flex', alignItems: 'center', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', padding: '0 10px', cursor: 'pointer', color: '#000', overflow: 'hidden' }}
              >
                {colorePallino && <span title="Stato promemoria check" style={{ flex: '0 0 auto', width: 11, height: 11, borderRadius: '50%', background: colorePallino, marginRight: 7 }} />}<span style={{ minWidth: 0, fontSize: 13, fontWeight: 700, color: coloreNome, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(a.cliente)}</span>
              </button>
            )}
            <button
              type="button"
              aria-label={`Cambia data ${nomeCliente(a.cliente)}`}
              disabled={salvataggio}
              onClick={async () => { const ora = await completaOraInAttesa(a); setPopupData({ appuntamento: { ...a, ora }, meseVista: { anno: Number(a.data.slice(0, 4)), mese: Number(a.data.slice(5, 7)) - 1 }, dataSel: a.data, dataPronta: '' }); setPopupOra(null); setMenuClienteId(null); setAssocia(null); setConfermaEliminaId(null); setConfermaEliminaOmbraId(null); setPosizioneConfermaElimina(null); setErrore(''); }}
              style={{ ...stileRiquadroRiga, position: 'relative', width: 36, minWidth: 36, maxWidth: 36, background: '#fff', border: '1px solid #4d0000', cursor: 'pointer', color: '#4d0000', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              <span aria-hidden="true" style={{ position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: '50%', background: GRADIENTE_BORDEAUX, border: '1px solid #fff' }} />
            </button>
            <div data-popup-sul-posto style={{ position: 'relative', width: 36, minWidth: 36, maxWidth: 36, height: 36, display: 'flex' }}>
              <button
                type="button"
                aria-label={`Elimina appuntamento ${nomeCliente(a.cliente)}`}
                aria-haspopup="dialog"
                aria-expanded={confermaEliminaId === a.cliente.id}
                disabled={salvataggio}
                onClick={(e) => {
                  if (confermaEliminaId === a.cliente.id) {
                    setConfermaEliminaId(null); setPosizioneConfermaElimina(null);
                  } else {
                    // Posizione fissa calcolata dalla X: il pop-up
                    // esce oltre il riquadro del calendario e, se
                    // sotto non c'è spazio, si apre verso l'alto.
                    const r = e.currentTarget.getBoundingClientRect();
                    const larghezza = Math.min(220, window.innerWidth - 24);
                    const left = Math.max(12, Math.min(r.right - larghezza, window.innerWidth - larghezza - 12));
                    const sopra = r.bottom + 7 + 140 > window.innerHeight - 12 && r.top > 140;
                    setPosizioneConfermaElimina(sopra
                      ? { left, bottom: window.innerHeight - r.top + 7, sopra: true }
                      : { left, top: r.bottom + 7, sopra: false });
                    setConfermaEliminaId(a.cliente.id);
                  }
                  setAssocia(null);
                }}
                style={{ ...stileRiquadroRiga, width: 36, minWidth: 36, maxWidth: 36, background: GRADIENTE_BORDEAUX, border: 'none', cursor: 'pointer', color: '#fff', fontSize: 15, fontWeight: 800, padding: 0 }}
              >×</button>
              {confermaEliminaId === a.cliente.id && (
                <div
                  role="alertdialog"
                  aria-label={`Rimuovere appuntamento ${nomeCliente(a.cliente)}`}
                  data-no-pull-refresh
                  style={{ position: 'absolute', right: 0, top: 'calc(100% + 7px)', zIndex: 1000, width: 220, maxWidth: 'calc(100vw - 24px)', boxSizing: 'border-box', background: '#fff', border: '1px solid #4d0000', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.28)', padding: 10, color: '#000' }}
                >
                  <span aria-hidden="true" style={{ position: 'absolute', ...(posizioneConfermaElimina?.sopra ? { bottom: -6, borderBottom: '1px solid #4d0000', borderRight: '1px solid #4d0000' } : { top: -6, borderTop: '1px solid #4d0000', borderLeft: '1px solid #4d0000' }), right: 12, width: 10, height: 10, background: '#fff', transform: 'rotate(45deg)' }} />
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#4d0000' }}>Rimuovere appuntamento?</div>
                  <div style={{ fontSize: 12, marginTop: 3, overflowWrap: 'anywhere' }}>
                    {nomeCliente(a.cliente)}{oraEffettiva ? ` · ${oraEffettiva}` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 9 }}>
                    <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setConfermaEliminaId(null)}>Annulla</button>
                    <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => elimina(a)}>{salvataggio ? 'Rimozione…' : 'Rimuovi'}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          {interagendo && promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data) && (
            <div role="note" style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 8, padding: '7px 10px', fontSize: 12, marginTop: 5 }}>
              <strong>Avviso solo coach: promemoria già inviato</strong> — Se modifichi o elimini questo check, avvisa tu il cliente in chat: nessun messaggio automatico.
            </div>
          )}
          {menuClienteId === a.cliente.id && a.manuale && associa?.id === a.cliente.id && confermaEliminaId !== a.cliente.id && (
            <div data-popup-sul-posto style={{ marginTop: 5 }}>
              {associa.confermaId ? (() => {
                const voce = vocePerCliente.get(associa.confermaId);
                if (!voce) return null;
                const [anno, mese, giorno] = voce.data.split('-');
                return (
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>
                      {nomeCliente(voce.cliente)} ha già un check il {giorno}-{mese}-{anno}{voce.ora ? ` alle ${voce.ora}` : ''}. Sostituirlo con questo appuntamento?
                    </span>
                    <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setAssocia({ ...associa, confermaId: '' })}>Annulla</button>
                    <button type="button" className="btn" disabled={salvataggio} onClick={() => associaCliente(a, voce)}>{salvataggio ? 'Associazione…' : 'Associa'}</button>
                  </div>
                );
              })() : (
                <>
                  <input
                    type="text"
                    aria-label="Cerca cliente da associare"
                    value={associa.testo}
                    onChange={(e) => setAssocia({ ...associa, testo: e.target.value, confermaId: '' })}
                    placeholder="Cerca cliente da associare"
                    autoComplete="off"
                    className="no-zoom"
                    style={{ ...stileInput, width: '100%', boxSizing: 'border-box', height: 32, minHeight: 32, maxHeight: 32, padding: '2px 6px', lineHeight: 1 }}
                  />
                  {associa.testo.trim() && suggerimentiAssocia.length === 0 && (
                    <p className="etichetta" style={{ margin: '5px 0 0' }}>Nessun cliente trovato.</p>
                  )}
                  {suggerimentiAssocia.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                      {suggerimentiAssocia.map((voce) => (
                        <button
                          key={voce.cliente.id}
                          type="button"
                          disabled={salvataggio}
                          onClick={() => scegliAssociazione(a, voce)}
                          style={{ ...stileVoceElenco, background: '#fff' }}
                        >
                          <span style={{ ...stileTestoVoce, fontSize: 13, fontWeight: 700 }}>{nomeCliente(voce.cliente)}</span>
                          <span style={{ ...stileTestoVoce, fontSize: 11, color: '#666', marginTop: 1 }}>
                            {voce.scheda ? 'Scheda presente · sincronizza Prossimo check' : 'Senza programmazione · solo calendario'}
                            {dataIsoValida(voce.data) ? ' · check già presente' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        );
      })}

      {ombreDelGiorno.map((o) => (
        <div key={o.id} style={{ marginBottom: 5, opacity: 0.45 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr) 36px', gap: 5, alignItems: 'stretch', height: 36 }}>
            <div style={{ ...stileRiquadroRiga, width: 58, minWidth: 58, maxWidth: 58, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2f2f2', border: '1px dashed #c9c9c9', padding: '0 6px', color: '#8a6a6a', fontSize: 13, fontWeight: 800 }}>{o.ora || '--:--'}</div>
            <div aria-label={`Appuntamento storico ${nomeCliente(o.cliente)}`} style={{ ...stileRiquadroRiga, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, background: '#f2f2f2', border: '1px dashed #c9c9c9', padding: '0 10px', color: '#777', overflow: 'hidden' }}>
              <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(o.cliente)}</span>
              <span style={{ flex: '0 0 auto', fontSize: 10, fontStyle: 'italic', color: '#999' }}>storico</span>
            </div>
            <div data-popup-sul-posto style={{ position: 'relative', width: 36, minWidth: 36, maxWidth: 36, height: 36, display: 'flex' }}>
              <button
                type="button"
                aria-label={`Elimina ombra storico ${nomeCliente(o.cliente)}`}
                aria-haspopup="dialog"
                aria-expanded={confermaEliminaOmbraId === o.id}
                disabled={salvataggio}
                onClick={() => setConfermaEliminaOmbraId(confermaEliminaOmbraId === o.id ? null : o.id)}
                style={{ ...stileRiquadroRiga, width: 36, minWidth: 36, maxWidth: 36, background: '#f2f2f2', border: '1px dashed #c9c9c9', cursor: 'pointer', color: '#8a6a6a', fontSize: 15, fontWeight: 800, padding: 0 }}
              >×</button>
              {confermaEliminaOmbraId === o.id && (
                <div
                  role="alertdialog"
                  aria-label={`Rimuovere ombra storico ${nomeCliente(o.cliente)}`}
                  data-no-pull-refresh
                  style={{ position: 'absolute', right: 0, top: 'calc(100% + 7px)', zIndex: 1000, width: 220, maxWidth: 'calc(100vw - 24px)', boxSizing: 'border-box', background: '#fff', border: '1px solid #4d0000', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.28)', padding: 10, color: '#000', opacity: 1 }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#4d0000' }}>Rimuovere ombra storico?</div>
                  <div style={{ fontSize: 12, marginTop: 3, overflowWrap: 'anywhere' }}>
                    {nomeCliente(o.cliente)}{o.ora ? ` · ${o.ora}` : ''} · solo storico, appuntamento attivo intatto
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 9 }}>
                    <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setConfermaEliminaOmbraId(null)}>Annulla</button>
                    <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => eliminaOmbra(o)}>{salvataggio ? 'Rimozione…' : 'Rimuovi'}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
      {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
      {popupData && (() => {
        const a = popupData.appuntamento;
        const cellePopup = celleMese(popupData.meseVista.anno, popupData.meseVista.mese);
        const elencoSel = perGiorno.get(popupData.dataSel) || [];
        const spostaPopup = spostaPopupMese;
        // Portal su body: il pop-up centrale non vive più dentro
        // Tendina/lista calendario (overflow, inert in chiusura e
        // pop-up sul posto zIndex 1000 non possono coprirlo o
        // intercettarne i tocchi). Grafica e posizione invariate.
        return createPortal(
          <div
            role="dialog"
            aria-modal="true"
            data-popup-centrale="1"
            aria-label="Cambia data appuntamento"
            data-no-pull-refresh
            className="popup-calendario-coach"
            style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, boxSizing: 'border-box' }}
            onClick={() => !salvataggio && setPopupData(null)}
          >
            <div
              className="popup-calendario-coach-riquadro"
              style={{ background: '#fff', borderRadius: 12, padding: 14, width: '100%', maxWidth: 420, maxHeight: '90dvh', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong className="popup-centrale-titolo" style={{ fontSize: 16 }}>Cambia data</strong>
                <button type="button" aria-label="Chiudi" disabled={salvataggio} onClick={() => setPopupData(null)} style={{ width: 32, height: 32, background: GRADIENTE_BORDEAUX, border: 'none', borderRadius: 8, color: '#fff', fontSize: 15, fontWeight: 800, cursor: 'pointer', padding: 0 }}>×</button>
              </div>
              <p className="popup-centrale-sottotitolo" style={{ margin: '6px 0 0', fontSize: 13 }}>
                <strong>{nomeCliente(a.cliente)}</strong> · {a.ora || '--:--'} · ora {titoloGiorno(a.data).toLowerCase()}
              </p>
              {promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data) && (
                <div role="note" style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 8, padding: '7px 10px', fontSize: 12, marginTop: 8 }}>
                  <strong>Avviso solo coach: promemoria già inviato</strong> — Se modifichi o elimini questo check, avvisa tu il cliente in chat: nessun messaggio automatico.
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
                <button type="button" className="btn secondario" aria-label="Mese precedente" onClick={() => spostaPopup(-1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>‹</button>
                <strong style={{ color: '#4d0000', fontSize: 15 }}>{MESI[popupData.meseVista.mese]} {popupData.meseVista.anno}</strong>
                <button type="button" className="btn secondario" aria-label="Mese successivo" onClick={() => spostaPopup(1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>›</button>
              </div>
              <div
                key={`${popupData.meseVista.anno}-${popupData.meseVista.mese}`}
                className={slideMesePopup > 0 ? 'slide-mese-avanti' : slideMesePopup < 0 ? 'slide-mese-indietro' : undefined}
                {...swipeMesePopup.gestori}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 3, marginTop: 8, touchAction: 'none', ...swipeMesePopup.stileSlide }}
              >
                {GIORNI.map((g) => (
                  <div key={g} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666', padding: '2px 0' }}>{g}</div>
                ))}
                {cellePopup.map((iso, i) => (iso === null ? <div key={`vuota-popup-${i}`} aria-hidden="true" style={stileCellaVuota} /> : (
                  <button
                    key={iso}
                    type="button"
                    disabled={salvataggio}
                    onPointerDown={(e) => { toccoGiornoPopupRef.current = { iso, x: e.clientX, y: e.clientY }; }}
                    onPointerUp={(e) => {
                      // Tap gestito al rilascio sul giorno toccato:
                      // non dipende dal click sintetico iOS, che può
                      // essere ingoiato/riassegnato da transform
                      // swipe, scroll interno pop-up o overlay.
                      // Movimento ampio = swipe/scroll, mai selezione.
                      const inizio = toccoGiornoPopupRef.current;
                      toccoGiornoPopupRef.current = null;
                      if (!inizio || inizio.iso !== iso || salvataggio) return;
                      if (Math.hypot(e.clientX - inizio.x, e.clientY - inizio.y) > 24) return;
                      clickGiornoPopupGestitoRef.current = { iso, fino: Date.now() + 700 };
                      if (popupData.dataPronta !== iso) { setPopupData((v) => ({ ...v, dataSel: iso, dataPronta: iso })); setErrore(''); return; }
                      salva(a, iso, a.ora || '', () => setPopupData(null));
                    }}
                    onPointerCancel={() => { toccoGiornoPopupRef.current = null; }}
                    onClick={() => {
                      // Click da tastiera/mouse senza pointerup tap;
                      // click sintetico dopo pointerup già gestito va
                      // ignorato, altrimenti primo/secondo tocco si
                      // confondono nello stesso gesto.
                      const gestito = clickGiornoPopupGestitoRef.current;
                      if (gestito.iso === iso && Date.now() < gestito.fino) return;
                      if (salvataggio || swipeMesePopup.clickBloccato()) return;
                      if (popupData.dataPronta !== iso) { setPopupData((v) => ({ ...v, dataSel: iso, dataPronta: iso })); setErrore(''); return; }
                      salva(a, iso, a.ora || '', () => setPopupData(null));
                    }}
                    aria-label={iso === popupData.dataPronta ? `${titoloGiorno(iso)}, tocca di nuovo per spostare qui` : titoloGiorno(iso)}
                    aria-pressed={iso === popupData.dataSel}
                    style={{
                      ...stileCellaGiorno, padding: '3px 0 2px', cursor: 'pointer',
                      border: iso === popupData.dataSel ? '2px solid #4d0000' : '1px solid #d8d8d8',
                      background: iso === popupData.dataSel ? GRADIENTE_BORDEAUX : iso === oggiIso ? '#e6e6e6' : '#fff',
                      color: iso === popupData.dataSel ? '#fff' : '#000',
                      boxShadow: iso === popupData.dataPronta ? 'inset 0 0 0 2px #fff' : undefined,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, position: 'relative',
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: iso === oggiIso || iso === popupData.dataSel ? 800 : 500, lineHeight: 1 }}>{Number(iso.slice(8, 10))}</span>
                    <span aria-hidden="true" style={{ display: 'flex', gap: 2, minHeight: 5 }}>
                      {(perGiorno.get(iso) || []).slice(0, 3).map((altro) => (
                        <span key={altro.cliente.id} style={{ width: 5, height: 5, borderRadius: '50%', background: iso === popupData.dataSel ? '#fff' : GRADIENTE_BORDEAUX }} />
                      ))}
                    </span>
                  </button>
                )))}
              </div>
              <h4 style={{ margin: '12px 0 6px', color: '#4d0000' }}>Appuntamenti di {titoloGiorno(popupData.dataSel).toLowerCase()}</h4>
              {elencoSel.length === 0 && (ombrePerGiorno.get(popupData.dataSel) || []).length === 0 && <p className="etichetta">Nessun appuntamento.</p>}
              {elencoSel.map((altro) => (
                <div key={altro.cliente.id} style={{ ...stileRiquadroRiga, display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', alignItems: 'center', gap: 10, background: '#e6e6e6', border: '1px solid #b4b4b4', padding: '0 10px', marginBottom: 5, overflow: 'hidden' }}>
                  <strong style={{ color: '#4d0000', fontSize: 13, width: 52, minWidth: 52, maxWidth: 52 }}>{altro.ora || '--:--'}</strong>
                  <span style={{ minWidth: 0, fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(altro.cliente)}{altro.cliente.id === a.cliente.id ? ' (questo appuntamento)' : ''}</span>
                </div>
              ))}
              {(ombrePerGiorno.get(popupData.dataSel) || []).map((o) => (
                <div key={o.id} style={{ ...stileRiquadroRiga, display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr) auto', alignItems: 'center', gap: 10, background: '#f2f2f2', border: '1px dashed #c9c9c9', padding: '0 10px', marginBottom: 5, overflow: 'hidden', opacity: 0.45 }}>
                  <strong style={{ color: '#8a6a6a', fontSize: 13, width: 52, minWidth: 52, maxWidth: 52 }}>{o.ora || '--:--'}</strong>
                  <span style={{ minWidth: 0, fontSize: 13, fontWeight: 700, color: '#777', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(o.cliente)}</span>
                  <span style={{ fontSize: 10, fontStyle: 'italic', color: '#999' }}>storico</span>
                </div>
              ))}
              {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
            </div>
          </div>,
          document.body,
        );
      })()}
      <div aria-hidden="true" style={{ height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999, marginTop: 12 }} />
    </div>
  );
}
