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
// visibile/focus e flash persistente finché non si ferma.

export const CHIAVE_TIMER = 'timer-allenamento-v1';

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
  const base = { minuti: 1, secondi: 0, stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso' };
  if (!grezzo || typeof grezzo !== 'object') return base;
  const minuti = Math.min(10, Math.max(0, Math.round(Number(grezzo.minuti) || 0)));
  const secondi = Math.min(59, Math.max(0, Math.round(Number(grezzo.secondi) || 0)));
  const stato = ['fermo', 'in-corso', 'pausa', 'finito'].includes(grezzo.stato) ? grezzo.stato : 'fermo';
  const scadenza = Number(grezzo.scadenza) || null;
  const rimastiMs = grezzo.rimastiMs == null ? null : Math.max(0, Number(grezzo.rimastiMs) || 0);
  const posizionePopup = grezzo.posizionePopup === 'alto' ? 'alto' : 'basso';
  // Scaduto mentre l'app era chiusa/sospesa: resta finito e lampeggia
  // al ritorno, non riparte e non si perde.
  if (stato === 'in-corso' && scadenza && scadenza <= adesso) {
    return { minuti, secondi, stato: 'finito', scadenza: null, rimastiMs: 0, posizionePopup };
  }
  return { minuti, secondi, stato, scadenza: stato === 'in-corso' ? scadenza : null, rimastiMs, posizionePopup };
}

let stato = { minuti: 1, secondi: 0, stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso' };
let normaleVisibile = 0;
let caricato = false;
let intervallo = null;
let audio = null;
let nodiProgrammati = [];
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
  nodiProgrammati.forEach((n) => { try { n.stop(); } catch { /* già fermo */ } try { n.disconnect(); } catch { /* già scollegato */ } });
  nodiProgrammati = [];
}

function contestoAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  return audio;
}

function programmaBeep(quandoMs) {
  cancellaBeepProgrammati();
  try {
    const ctx = contestoAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
  } catch { /* audio non disponibile */ }
}

function suonaOra() {
  // Se i beep programmati stanno già suonando col contesto attivo,
  // non duplicarli; se il contesto era sospeso (background iOS),
  // cancellali e prova a suonare adesso.
  if (audio && audio.state === 'running' && nodiProgrammati.length) return;
  programmaBeep(Date.now());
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
    aggiorna({ stato: 'finito', scadenza: null, rimastiMs: 0 });
    rilasciaWakeLock();
    if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]);
    suonaOra();
    return;
  }
  // Emette solo quando cambia il secondo mostrato.
  if (foto.rimasti !== secondiRimasti(stato)) emetti();
}

function avviaControllo() {
  if (intervallo) return;
  intervallo = setInterval(controllaScadenza, 200);
  const risveglio = () => {
    if (stato.stato === 'in-corso') chiediWakeLock();
    controllaScadenza();
    if (stato.stato === 'finito') suonaOra();
  };
  document.addEventListener('visibilitychange', risveglio);
  window.addEventListener('focus', risveglio);
  window.addEventListener('pageshow', risveglio);
  // Primo tocco dopo un ritorno in app: sblocca l'audio finito
  // mentre l'app era chiusa/sospesa.
  window.addEventListener('pointerdown', () => { if (stato.stato === 'finito') suonaOra(); }, { passive: true });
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
    // Audio non riavviabile senza gesto utente: i beep si
    // riprogrammano al primo start/tocco, scadenza e flash restano.
    chiediWakeLock();
    controllaScadenza();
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
    secondi: Math.min(59, Math.max(0, Math.round(Number(secondi) || 0))),
    stato: 'fermo', scadenza: null, rimastiMs: null, posizionePopup: 'basso',
  });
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

// Pausa: ferma il conteggio ai secondi rimasti (o silenzia il
// finito). Nel pop-up la pausa resta visibile; solo il reset lo
// fa scomparire.
export function pausaTimer() {
  cancellaBeepProgrammati();
  rilasciaWakeLock();
  if (navigator.vibrate) navigator.vibrate(0);
  if (stato.stato === 'in-corso' && stato.scadenza) {
    aggiorna({ stato: 'pausa', scadenza: null, rimastiMs: Math.max(0, stato.scadenza - Date.now()) });
  } else if (stato.stato === 'finito') {
    aggiorna({ stato: 'pausa', scadenza: null, rimastiMs: 0 });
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
