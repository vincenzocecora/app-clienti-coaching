// Timer Allenamento unico per tutta l'app (Vincenzo, 2026-12-21).
//
// Regola: sulla programmazione (sezione Allenamento) il timer si
// vede normale nella barra; uscendo dalla sezione resta attivo come
// piccolo pop-up sopra ogni cosa, finché non suona. Il pop-up
// parte dal bordo inferiore dell'app (mai riferito a una barra):
// swipe verso l'alto lo porta in alto, swipe verso il basso lo
// riporta in basso, e la posizione scelta resta salvata finché
// il timer non riparte da fermo/reset.
// Il conteggio è reale: si salva la scadenza
// (timestamp), non si decrementa un contatore, così anche se il
// browser rallenta/sospende i timer in background, al risveglio il
// tempo rimasto è quello vero e la fine scatta subito.
//
// Limite iOS/PWA: con app chiusa o schermo bloccato il sistema può
// sospendere JavaScript e audio; nessun timer web può garantire il
// suono in quel caso. Qui si fa il massimo consentito: scadenza
// persistente, beep programmati in anticipo con WebAudio, wake lock
// mentre è in primo piano, ricalcolo immediato a ogni ritorno
// visibile/focus e flash persistente finché non si ferma. Reload
// pagina durante il countdown (punto 21): i beep si riprogrammano
// subito alla scadenza salvata e di nuovo al primo tocco/tasto o
// ritorno visibile, perché iOS riavvia l'AudioContext sospeso e
// senza gesto utente può non farlo suonare. Regola Vincenzo: app
// aperta in primo piano a scadenza (pop-up o Allenamento) = solo
// beep in app, ack dedicata e nessun push/banner; background/
// sospesa/chiusa = nessuna ack e push+banner dal cron separato
// (chiusa non è un requisito). Pausa/reset prima della scadenza
// annullano la push; pausa sul finito silenzia suono/flash,
// conserva ack da confermare e pop-up sull'ultimo countdown.

export const CHIAVE_TIMER = 'timer-allenamento-v1';

// Secondi selezionabili sulla rotella (Vincenzo, 2026-12-30):
// solo 00-15-30-45, minuti invariati. La regola vale solo per
// l'impostazione: countdown e pausa mostrano il secondo esatto
// rimasto (pausa a 58 resta 58, a 42 resta 42) e la ripresa
// riparte da lì; i quarti tornano solo se l'utente scorre la
// rotella da fermo/in pausa per reimpostare.
export const SECONDI_TIMER = [0, 15, 30, 45];

export function normalizzaSecondiTimer(secondi) {
  const s = Math.min(59, Math.max(0, Math.round(Number(secondi) || 0)));
  return Math.min(45, Math.round(s / 15) * 15);
}

// Fermate della rotella secondi per stato: in corso/finito tutti
// i 60 secondi del countdown; in pausa i quarti selezionabili
// più il secondo esatto rimasto, così la pausa si vede e resta
// precisa senza snap al quarto; da fermo solo i quarti.
export function valoriSecondiRotellaTimer(stato, secondi) {
  if (stato === 'in-corso' || stato === 'finito') {
    return Array.from({ length: 60 }, (_, n) => n);
  }
  if (stato === 'pausa') {
    const esatti = Math.min(59, Math.max(0, Math.round(Number(secondi) || 0)));
    return [...new Set([...SECONDI_TIMER, esatti])].sort((a, b) => a - b);
  }
  return SECONDI_TIMER;
}

export function formattaTimer(secondi) {
  const s = Math.max(0, Math.ceil(Number(secondi) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Le rotelle sono l'unico numero in barra: da fermo mostrano il
// tempo impostato, in corso/pausa/finito diventano il countdown.
export function minutiSecondiTimer(timer) {
  if (!timer || timer.stato === 'fermo') {
    return { minuti: timer?.minuti || 0, secondi: timer?.secondi || 0 };
  }
  const rimasti = Math.max(0, Math.ceil(Number(timer.rimasti) || 0));
  return { minuti: Math.floor(rimasti / 60), secondi: rimasti % 60 };
}

export function secondiRimasti(stato, adesso = Date.now()) {
  if (!stato) return 0;
  if (stato.stato === 'in-corso' && stato.scadenza) {
    return Math.max(0, Math.ceil((stato.scadenza - adesso) / 1000));
  }
  if (stato.stato === 'finito') return 0;
  if (stato.rimastiMs != null) return Math.max(0, Math.ceil(stato.rimastiMs / 1000));
  return Math.max(0, (stato.minuti || 0) * 60 + (stato.secondi || 0));
}

// Swipe verticale sul pop-up: oltre la soglia, giù = bordo
// inferiore dell'app, su = bordo superiore. Sotto soglia è un tocco.
export function posizionePopupDaSwipe(deltaY, soglia = 24) {
  if (!Number.isFinite(deltaY) || Math.abs(deltaY) < soglia) return null;
  return deltaY > 0 ? 'basso' : 'alto';
}

export function normalizzaTimerSalvato(grezzo, adesso = Date.now()) {
  const base = { minuti: 1, secondi: 0, stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso', suonatoInApp: false, finitoInPrimoPiano: false, scadenzaFinito: null };
  if (!grezzo || typeof grezzo !== 'object') return base;
  const minuti = Math.min(10, Math.max(0, Math.round(Number(grezzo.minuti) || 0)));
  const secondi = normalizzaSecondiTimer(grezzo.secondi);
  const stato = ['fermo', 'in-corso', 'pausa', 'finito'].includes(grezzo.stato) ? grezzo.stato : 'fermo';
  const scadenza = Number(grezzo.scadenza) || null;
  const rimastiMs = grezzo.rimastiMs == null ? null : Math.max(0, Number(grezzo.rimastiMs) || 0);
  const posizionePopup = grezzo.posizionePopup === 'alto' ? 'alto' : 'basso';
  // Ack foreground già maturata prima di reload/pausa: si conserva
  // solo su finito/pausa, così il client può confermarla al server.
  // Un finito scoperto al ritorno da background/chiusa non la crea.
  // Conservata anche dopo pausa/reset/riavvio immediato finché il
  // client non conferma ack: scadenzaFinito la lega alla sua riga.
  const suonatoInApp = grezzo.suonatoInApp === true;
  const finitoInPrimoPiano = grezzo.finitoInPrimoPiano === true;
  const scadenzaFinito = Number(grezzo.scadenzaFinito) || null;
  // Scaduto mentre l'app era chiusa/sospesa: resta finito e lampeggia
  // al ritorno, non riparte e non si perde; nessuna ack foreground.
  if (stato === 'in-corso' && scadenza && scadenza <= adesso) {
    return { minuti, secondi, stato: 'finito', scadenza: null, rimastiMs: 0, posizionePopup, suonatoInApp: false, finitoInPrimoPiano: false, scadenzaFinito: scadenza };
  }
  return { minuti, secondi, stato, scadenza: stato === 'in-corso' ? scadenza : null, rimastiMs, posizionePopup, suonatoInApp, finitoInPrimoPiano, scadenzaFinito };
}

let stato = { minuti: 1, secondi: 0, stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso', suonatoInApp: false, finitoInPrimoPiano: false, scadenzaFinito: null };
let normaleVisibile = 0;
let caricato = false;
let intervallo = null;
let audio = null;
let nodiProgrammati = [];
let scadenzaBeepProgrammati = null;
let generazioneBeep = 0;
let wakeLock = null;
const ascoltatori = new Set();

function istantanea() {
  return { ...stato, rimasti: secondiRimasti(stato), normaleVisibile: normaleVisibile > 0 };
}
let foto = istantanea();

function emetti() {
  foto = istantanea();
  ascoltatori.forEach((fn) => { try { fn(); } catch { /* ascoltatore guasto */ } });
}

function salva() {
  try { window.localStorage.setItem(CHIAVE_TIMER, JSON.stringify(stato)); } catch { /* storage pieno/bloccato */ }
}

function aggiorna(patch) {
  stato = { ...stato, ...patch };
  salva();
  emetti();
}

function cancellaBeepProgrammati() {
  generazioneBeep += 1;
  nodiProgrammati.forEach((n) => { try { n.stop(); } catch { /* già fermo */ } try { n.disconnect(); } catch { /* già scollegato */ } });
  nodiProgrammati = [];
  scadenzaBeepProgrammati = null;
}

function contestoAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  return audio;
}

// Programma i 10 beep alla scadenza. Restituisce true solo se il
// contesto audio è attivo: con contesto sospeso (reload iOS senza
// gesto) i beep sono programmati ma currentTime è congelato,
// quindi al resume partirebbero in ritardo di quanto è durato il
// blocco: per questo, quando il resume riesce, si riprogramma una
// volta alla stessa scadenza reale. La generazione evita che un
// resume vecchio riprogrammi dopo pausa/reset/nuovo avvio.
function programmaBeep(quandoMs) {
  cancellaBeepProgrammati();
  const generazione = generazioneBeep;
  try {
    const ctx = contestoAudio();
    if (!ctx) return false;
    const eraSospeso = ctx.state !== 'running';
    if (eraSospeso) {
      ctx.resume().then(() => {
        if (generazione !== generazioneBeep || ctx.state !== 'running') return;
        if (stato.stato === 'in-corso' && stato.scadenza) {
          programmaBeep(stato.scadenza);
        } else if (stato.stato === 'finito') {
          programmaBeep(Date.now());
          segnaSuonatoInAppSePrimoPiano();
        }
      }).catch(() => {});
    }
    const inizio = ctx.currentTime + Math.max(0, (quandoMs - Date.now()) / 1000);
    for (let i = 0; i < 10; i += 1) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 880;
      const t = inizio + i * 0.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.5);
      nodiProgrammati.push(o);
    }
    scadenzaBeepProgrammati = quandoMs;
    return ctx.state === 'running';
  } catch { return false; }
}

// Finestra ack foreground: il waiter aspetta 2 secondi dopo la
// scadenza prima di decidere l'invio, così l'ack del suono in app
// può fermare push/banner e il background resta puntuale.
export const FINESTRA_ACK_TIMER_MS = 2000;

function segnaSuonatoInAppSePrimoPiano() {
  if (stato.stato !== 'finito' || stato.suonatoInApp
    || !stato.finitoInPrimoPiano || !stato.scadenzaFinito) return;
  if (typeof document === 'undefined'
    || document.visibilityState !== 'visible') return;
  if (Date.now() - stato.scadenzaFinito > FINESTRA_ACK_TIMER_MS) return;
  aggiorna({ suonatoInApp: true });
}

// Suona adesso a timer finito; true = suono davvero partito (o già
// in corso). Solo quel caso, in primo piano puntuale, genera ack.
function suonaOra() {
  // Se i beep programmati stanno già suonando col contesto attivo,
  // non duplicarli; se il contesto era sospeso (background iOS),
  // cancellali e prova a suonare adesso.
  if (audio && audio.state === 'running' && nodiProgrammati.length) return true;
  return programmaBeep(Date.now());
}

function suonaSeFinito() {
  if (stato.stato === 'finito' && suonaOra()) segnaSuonatoInAppSePrimoPiano();
}

// Reload/ritorno/tocco durante il countdown: riprogramma i beep
// alla scadenza salvata se non sono già programmati lì con audio
// attivo. Con audio sospeso riprogramma comunque: il tocco è il
// gesto che sblocca iOS e la correzione al resume riallinea i tempi.
function riprogrammaBeepCountdown() {
  if (stato.stato !== 'in-corso' || !stato.scadenza) return;
  if (audio && audio.state === 'running'
    && scadenzaBeepProgrammati === stato.scadenza && nodiProgrammati.length) return;
  programmaBeep(stato.scadenza);
}

async function chiediWakeLock() {
  try {
    if (!wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener?.('release', () => { wakeLock = null; });
    }
  } catch { wakeLock = null; }
}

function rilasciaWakeLock() {
  try { wakeLock?.release(); } catch { /* già rilasciato */ }
  wakeLock = null;
}

function controllaScadenza() {
  if (stato.stato !== 'in-corso' || !stato.scadenza) return;
  if (Date.now() >= stato.scadenza) {
    const scadenzaFinito = stato.scadenza;
    // Primo piano solo se scadenza osservata puntuale e visibile:
    // un ritorno da background dopo la scadenza non deve ackare la
    // push+banner dovuta per il periodo in background.
    const finitoInPrimoPiano = typeof document !== 'undefined'
      && document.visibilityState === 'visible'
      && Date.now() - scadenzaFinito <= FINESTRA_ACK_TIMER_MS;
    const suonato = suonaOra();
    aggiorna({
      stato: 'finito', scadenza: null, rimastiMs: 0,
      finitoInPrimoPiano, scadenzaFinito,
      suonatoInApp: finitoInPrimoPiano && suonato,
    });
    rilasciaWakeLock();
    if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]);
    return;
  }
  // Emette solo quando cambia il secondo mostrato.
  if (foto.rimasti !== secondiRimasti(stato)) emetti();
}

function avviaControllo() {
  if (intervallo) return;
  intervallo = setInterval(controllaScadenza, 200);
  const risveglio = () => {
    if (stato.stato === 'in-corso') {
      chiediWakeLock();
      riprogrammaBeepCountdown();
    }
    controllaScadenza();
    if (stato.stato === 'finito') suonaSeFinito();
  };
  document.addEventListener('visibilitychange', risveglio);
  window.addEventListener('focus', risveglio);
  window.addEventListener('pageshow', risveglio);
  // Primo tocco/tasto dopo reload o ritorno in app: è il gesto che
  // sblocca l'audio iOS. In countdown riprogramma i beep alla
  // scadenza; a timer finito suona.
  const gesto = () => {
    if (stato.stato === 'in-corso') riprogrammaBeepCountdown();
    else if (stato.stato === 'finito') suonaSeFinito();
  };
  window.addEventListener('pointerdown', gesto, { passive: true });
  window.addEventListener('keydown', gesto);
}

export function caricaTimer() {
  if (caricato || typeof window === 'undefined') return;
  caricato = true;
  try {
    const grezzo = window.localStorage.getItem(CHIAVE_TIMER);
    if (grezzo) stato = normalizzaTimerSalvato(JSON.parse(grezzo));
  } catch { /* dato illeggibile: si riparte da 1:00 fermo */ }
  avviaControllo();
  if (stato.stato === 'in-corso') {
    // Reload durante il countdown: beep riprogrammati subito alla
    // scadenza salvata. Su iOS il contesto riparte sospeso e senza
    // gesto può restare muto: primo tocco/tasto o ritorno visibile
    // riprogramma di nuovo, e la push server copre l'app chiusa.
    riprogrammaBeepCountdown();
    chiediWakeLock();
    controllaScadenza();
  } else if (stato.stato === 'finito') {
    // Reload dopo la scadenza: prova a suonare subito; se iOS lo
    // blocca, suona al primo tocco. Ack solo se già maturata in
    // primo piano prima del reload, mai per un ritorno background.
    suonaSeFinito();
  }
  emetti();
}

export function iscriviTimer(fn) {
  caricaTimer();
  ascoltatori.add(fn);
  return () => ascoltatori.delete(fn);
}

export function fotoTimer() {
  return foto;
}

export function segnaNormaleVisibile(visibile) {
  normaleVisibile = Math.max(0, normaleVisibile + (visibile ? 1 : -1));
  emetti();
}

// Posizione pop-up alto/basso: parte in basso; lo swipe la sposta
// e la scelta resta salvata tra pagine e riaperture finché il
// timer non riparte da fermo/reset.
export function impostaPosizionePopupTimer(posizionePopup) {
  const posizione = posizionePopup === 'basso' ? 'basso' : 'alto';
  if (stato.posizionePopup === posizione) return;
  aggiorna({ posizionePopup: posizione });
}

export function impostaTimer(minuti, secondi) {
  cancellaBeepProgrammati();
  rilasciaWakeLock();
  if (navigator.vibrate) navigator.vibrate(0);
  aggiorna({
    minuti: Math.min(10, Math.max(0, Math.round(Number(minuti) || 0))),
    secondi: normalizzaSecondiTimer(secondi),
    stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso',
  });
}

// Rotella minuti scorsa in pausa: cambia i minuti rimasti
// conservando il secondo esatto della pausa, senza snap ai
// quarti e restando in pausa pronta alla ripresa.
export function impostaMinutiPausaTimer(minuti, secondi) {
  if (stato.stato !== 'pausa') return;
  const m = Math.min(10, Math.max(0, Math.round(Number(minuti) || 0)));
  const s = Math.min(59, Math.max(0, Math.round(Number(secondi) || 0)));
  aggiorna({ rimastiMs: (m * 60 + s) * 1000 });
}

export function avviaTimer() {
  caricaTimer();
  const totale = stato.minuti * 60 + stato.secondi;
  const ripresa = stato.stato === 'pausa' && stato.rimastiMs > 0;
  const da = ripresa ? stato.rimastiMs : totale * 1000;
  if (da <= 0) return;
  const scadenza = Date.now() + da;
  // Partenza nuova: pop-up in basso. Ripresa dalla pausa: resta
  // dove lo swipe lo aveva messo.
  aggiorna({ stato: 'in-corso', scadenza, rimastiMs: da, ...(ripresa ? {} : { posizionePopup: 'basso' }) });
  programmaBeep(scadenza);
  chiediWakeLock();
}

// Pausa: in corso ferma il conteggio ai secondi rimasti. Sul
// finito (suono/flash) silenzia tutto e riporta il pop-up visibile
// all'ultimo countdown selezionato (minuti/secondi impostati),
// pronto a ripartire da quello con play; mai 00:00. Solo reset
// fa scomparire il pop-up.
export function pausaTimer() {
  cancellaBeepProgrammati();
  rilasciaWakeLock();
  if (navigator.vibrate) navigator.vibrate(0);
  if (stato.stato === 'in-corso' && stato.scadenza) {
    aggiorna({ stato: 'pausa', scadenza: null, rimastiMs: Math.max(0, stato.scadenza - Date.now()) });
  } else if (stato.stato === 'finito') {
    aggiorna({ stato: 'pausa', scadenza: null, rimastiMs: (stato.minuti * 60 + stato.secondi) * 1000 });
  }
}

// Unico tasto switch play/pausa (niente stop): in corso o finito mostra
// pausa e la preme; fermo o in pausa mostra play e riparte dai
// secondi rimasti.
export function alternaTimer() {
  if (stato.stato === 'in-corso' || stato.stato === 'finito') pausaTimer();
  else avviaTimer();
}

export function resettaTimer() {
  cancellaBeepProgrammati();
  rilasciaWakeLock();
  if (navigator.vibrate) navigator.vibrate(0);
  aggiorna({ stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso' });
}
