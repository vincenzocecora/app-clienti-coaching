import { supabase } from './supabase';
import { revisioneDiario } from './diario-condiviso';
import { revisioneAlimentiPersonalizzati } from './alimenti-personalizzati';
import { revisioneGiornateSalvate } from './giornate-salvate';
import { fetchAutenticata } from './sessione-api';
import { avvisaCoach } from './notifica-coach-client.js';
import { messaggioChatValido } from './limite-messaggio-chat.js';
import { TIPI_CODA_OFFLINE, errorePermanenteCoda, spostaVoceInQuarantena } from './coda-offline.js';
import { mostraAvviso } from './avvisi.js';
import { TESTO_MEMORIA_TELEFONO_PIENA, TESTO_QUARANTENA_CODA_OFFLINE } from './salvataggio-automatico.js';

// Offline dopo il primo accesso:
// - snapshot dei dati già caricati in localStorage (per utente);
// - coda delle modifiche fatte senza rete, sincronizzata al ritorno online;
// - al logout la cache personale viene cancellata (cancellaCachePersonale).
const PREFISSO = 'offline-v1:';
const CHIAVE_CODA = `${PREFISSO}coda`;
const CHIAVE_QUARANTENA = `${PREFISSO}coda-quarantena`;

const disponibile = () => typeof window !== 'undefined' && Boolean(window.localStorage);

// Quota memoria (audit21 punto 10): mai falso "salvato". Ogni
// scrittura locale restituisce l'esito; se lo spazio è pieno si
// avvisa in chiaro (con freno anti-ripetizione per gli autosave).
const ultimoAvvisoQuota = { cache: 0, coda: 0 };
function avvisaQuota(tipo) {
  const adesso = Date.now();
  if (adesso - ultimoAvvisoQuota[tipo] < 10000) return;
  ultimoAvvisoQuota[tipo] = adesso;
  mostraAvviso(TESTO_MEMORIA_TELEFONO_PIENA, 'errore');
}
const eQuotaPiena = (e) => e?.name === 'QuotaExceededError' || e?.code === 22 || e?.code === 1014;

export function salvaCache(chiave, valore) {
  if (!disponibile() || valore === undefined) return false;
  try {
    window.localStorage.setItem(PREFISSO + chiave, JSON.stringify({ salvatoIl: new Date().toISOString(), valore }));
    return true;
  } catch (e) {
    if (eQuotaPiena(e)) avvisaQuota('cache');
    return false;
  }
}

export function leggiCache(chiave) {
  if (!disponibile()) return null;
  try {
    const raw = window.localStorage.getItem(PREFISSO + chiave);
    return raw ? JSON.parse(raw).valore : null;
  } catch {
    return null;
  }
}

function leggiLista(chiave) {
  if (!disponibile()) return [];
  try {
    const lista = JSON.parse(window.localStorage.getItem(chiave) || '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function leggiCoda() {
  return leggiLista(CHIAVE_CODA);
}

export function leggiQuarantena() {
  return leggiLista(CHIAVE_QUARANTENA);
}

function scriviLista(chiave, lista, { liberaSnapshot = false } = {}) {
  if (!disponibile()) return false;
  try {
    window.localStorage.setItem(chiave, JSON.stringify(lista));
    return true;
  } catch (e) {
    if (!eQuotaPiena(e)) return false;
    if (liberaSnapshot) {
      // La coda vale più degli snapshot: libera le copie offline
      // (mai coda/quarantena) e riprova una volta sola.
      try {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith(PREFISSO) && k !== CHIAVE_CODA && k !== CHIAVE_QUARANTENA)
          .forEach((k) => window.localStorage.removeItem(k));
        window.localStorage.setItem(chiave, JSON.stringify(lista));
        return true;
      } catch { /* ancora piena: avviso sotto */ }
    }
    avvisaQuota('coda');
    return false;
  }
}

function scriviCoda(coda) {
  return scriviLista(CHIAVE_CODA, coda, { liberaSnapshot: true });
}

function scriviQuarantena(quarantena) {
  return scriviLista(CHIAVE_QUARANTENA, quarantena, { liberaSnapshot: true });
}

export const pendentiOffline = () => leggiCoda().length;
export const quarantenaOffline = () => leggiQuarantena().length;

// Accoda una modifica. Per la stessa scheda tiene solo l'ultima versione
// dei dati (le precedenti sono già contenute nell'ultima).
// Restituisce i pendenti, oppure -1 se NON è stata salvata sul
// telefono (quota piena/logout): chi chiama non deve dire "salvato".
let sincronizzazioneSospesa = false;

export function accoda(voce) {
  // Durante il logout la cache personale sta per essere cancellata:
  // accodare ora ricreerebbe dati personali dopo la pulizia.
  if (sincronizzazioneSospesa) return -1;
  let coda = leggiCoda();
  if (voce.tipo === 'scheda-cliente' || voce.tipo === 'scheda-coach') {
    coda = coda.filter((v) => !(v.tipo === voce.tipo && v.schedaId === voce.schedaId));
  }
  if (voce.tipo === 'notifica-coach') {
    // Stesso evento già in coda: un solo tentativo in attesa.
    const chiave = (v) => `${v.tipoEvento}:${v.riferimentoId || ''}:${v.schedaId || ''}:${v.feedbackId || ''}`;
    coda = coda.filter((v) => !(v.tipo === voce.tipo && chiave(v) === chiave(voce)));
  }
  if (voce.tipo === 'messaggi-letti') {
    const idsPrecedenti = coda
      .filter((v) => v.tipo === voce.tipo && v.clienteId === voce.clienteId)
      .flatMap((v) => v.ids || []);
    coda = coda.filter((v) => !(v.tipo === voce.tipo && v.clienteId === voce.clienteId));
    const ids = [...new Set([...idsPrecedenti, ...(voce.ids || [])])];
    // La rotta accetta max 500 ID: blocchi separati, mai voce velenosa.
    for (let i = 0; i < ids.length; i += 500) {
      coda.push({ ...voce, ids: ids.slice(i, i + 500), id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}-${i}`, creataIl: new Date().toISOString() });
    }
    return scriviCoda(coda) ? coda.length : -1;
  }
  coda.push({ ...voce, id: voce.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`), creataIl: new Date().toISOString() });
  // Una scheda più nuova sostituisce anche la sua voce in
  // quarantena: la copia rifiutata è superata, non resta pendente.
  if (voce.tipo === 'scheda-cliente' || voce.tipo === 'scheda-coach') {
    const quarantena = leggiQuarantena()
      .filter((v) => !(v.tipo === voce.tipo && v.schedaId === voce.schedaId));
    if (quarantena.length !== leggiQuarantena().length) scriviQuarantena(quarantena);
  }
  return scriviCoda(coda) ? coda.length : -1;
}

const CHIAVI_CLIENTE = ['diarioAlimentare', 'alimentiPersonalizzati', 'giornateAlimentari', 'feedbackMacro'];

// Se mentre il cliente era offline il coach ha cambiato la scheda, non
// sovrascrivere tutto: si prendono i dati del server e ci si applicano
// solo le parti che modifica il cliente (kg/rep/note, diario, alimenti
// personalizzati, giornate generate, feedback macro). Viceversa per
// l'editor coach: i dati del coach vincono, ma kg/rep/diario del cliente
// arrivati nel frattempo restano.
export function fondiScheda(server, locale, chiVince) {
  if (!server || typeof server !== 'object') return locale;
  if (!locale || typeof locale !== 'object') return server;
  const base = chiVince === 'cliente' ? { ...server } : { ...locale };
  const cliente = chiVince === 'cliente' ? locale : server;
  // Protezione Cestino (punto 11): se sul server la scheda è
  // cestinata, una copia vecchia in coda (cliente o editor) non la
  // resuscita mai. Il ripristino è solo l'azione esplicita dal
  // Cestino/editor, mai un autosave o una sincronizzazione.
  if (server.cestinata) base.cestinata = true;
  else if (chiVince === 'coach') delete base.cestinata;
  CHIAVI_CLIENTE.forEach((k) => { if (cliente[k] !== undefined) base[k] = cliente[k]; });
  // Dati condivisi (regola unica revisioni): vince la revisione più
  // alta; a pari revisione vince la copia sul server, così una copia
  // vecchia in coda non fa ricomparire voci eliminate.
  const diarioServer = revisioneDiario(server) >= revisioneDiario(locale) ? server : locale;
  if (diarioServer.diarioAlimentare !== undefined) base.diarioAlimentare = diarioServer.diarioAlimentare;
  if (diarioServer.diarioAlimentareMeta !== undefined) base.diarioAlimentareMeta = diarioServer.diarioAlimentareMeta;
  // Alimenti creati unici per cliente: anche offline vince sempre
  // la revisione più alta, così una copia vecchia in coda non fa
  // ricomparire un alimento eliminato o modificato.
  const personalizzatiServer = revisioneAlimentiPersonalizzati(server) >= revisioneAlimentiPersonalizzati(locale)
    ? server
    : locale;
  if (personalizzatiServer.alimentiPersonalizzati !== undefined) base.alimentiPersonalizzati = personalizzatiServer.alimentiPersonalizzati;
  if (personalizzatiServer.alimentiPersonalizzatiMeta !== undefined) base.alimentiPersonalizzatiMeta = personalizzatiServer.alimentiPersonalizzatiMeta;
  const giornateServer = revisioneGiornateSalvate(server) >= revisioneGiornateSalvate(locale) ? server : locale;
  if (giornateServer.giornateAlimentari !== undefined) base.giornateAlimentari = giornateServer.giornateAlimentari;
  if (giornateServer.giornateAlimentariMeta !== undefined) base.giornateAlimentariMeta = giornateServer.giornateAlimentariMeta;
  const programmiBase = Array.isArray(base.programmi) ? base.programmi : [];
  const programmiCliente = Array.isArray(cliente.programmi) ? cliente.programmi : [];
  base.programmi = programmiBase.map((pr, pi) => {
    const prCliente = programmiCliente[pi];
    if (!prCliente) return pr;
    return {
      ...pr,
      noteGenerali: prCliente.noteGenerali !== undefined ? prCliente.noteGenerali : pr.noteGenerali,
      esercizi: (pr.esercizi || []).map((e, ei) => {
        const eCliente = (prCliente.esercizi || [])[ei];
        if (!eCliente) return e;
        return { ...e, kg: eCliente.kg, repChiuse: eCliente.repChiuse, settimane: eCliente.settimane };
      }),
    };
  });
  return base;
}

let sincronizzazioneInCorso = null;

// Logout: la sincronizzazione in volo si ferma al prossimo giro e
// non riscrive più la coda (la cache personale viene cancellata
// subito dopo). Senza, una sync lenta ricreava la coda dopo la
// pulizia e il logout restava appeso o resurrectava dati personali.
export function sospendiSincronizzazioneCoda() {
  sincronizzazioneSospesa = true;
}

export function riprendiSincronizzazioneCoda() {
  sincronizzazioneSospesa = false;
}

// Invia in ordine le modifiche in coda. Errore di rete/transitorio:
// si ferma e il resto resta per il prossimo tentativo. Errore
// permanente per quel tipo di voce: solo quella voce va in
// quarantena (conservata sul telefono, segnalata) e il resto parte.
// Chiamate concorrenti (componente Offline, logout, timer) condividono
// la stessa promessa: prima la seconda tornava subito con pendenti>0 e
// il logout cancellava la cache mentre la prima stava ancora inviando.
export function sincronizzaCoda() {
  if (!disponibile() || sincronizzazioneSospesa || !navigator.onLine) {
    return Promise.resolve({ inviate: 0, pendenti: pendentiOffline(), quarantena: quarantenaOffline(), quarantinate: 0 });
  }
  if (sincronizzazioneInCorso) return sincronizzazioneInCorso;
  sincronizzazioneInCorso = sincronizzaCodaInterna()
    .finally(() => { sincronizzazioneInCorso = null; });
  return sincronizzazioneInCorso;
}

const erroreConStato = (messaggio, status) => Object.assign(new Error(messaggio), { status });

async function sincronizzaCodaInterna() {
  let inviate = 0;
  let quarantinate = 0;
  const notificheTentate = new Set();
  try {
    let coda = leggiCoda();
    while (coda.length > 0 && navigator.onLine && !sincronizzazioneSospesa) {
      const voce = coda[0];
      let error = null;
      let rimandaNotifica = false;
      if (voce.tipo === 'scheda-cliente' || voce.tipo === 'scheda-coach') {
        const { data: attuale, error: erroreLettura } = await supabase.from('schede').select('dati, updated_at').eq('id', voce.schedaId).maybeSingle();
        if (erroreLettura) error = erroreLettura;
        if (!error) {
          const serverPiuRecente = attuale?.updated_at && voce.baseUpdatedAt && attuale.updated_at > voce.baseUpdatedAt;
          // Per il coach si fonde sempre col server: il diario del
          // cliente arrivato nel frattempo non va mai sovrascritto.
          // Scheda cestinata sul server: si fonde sempre, così la voce
          // in coda non la resuscita nemmeno se il server non risulta
          // più recente della base locale.
          const dati = attuale && (serverPiuRecente || voce.tipo === 'scheda-coach' || attuale.dati?.cestinata)
            ? fondiScheda(attuale.dati, voce.dati, voce.tipo === 'scheda-cliente' ? 'cliente' : 'coach')
            : voce.dati;
          let query = supabase.from('schede').update({ dati, updated_at: new Date().toISOString() }).eq('id', voce.schedaId);
          if (voce.tipo === 'scheda-cliente' && voce.clienteId) query = query.eq('cliente_id', voce.clienteId);
          ({ error } = await query);
          if (!error && voce.tipo === 'scheda-cliente' && voce.clienteId && !voce.senzaNotificaFeedback) {
            // Feedback macro arrivati con questa sincronizzazione
            // (id non presenti sul server prima): banner al coach.
            // La rotta deduplica, quindi una riprova non duplica.
            const idsServer = new Set(
              (Array.isArray(attuale?.dati?.feedbackMacro) ? attuale.dati.feedbackMacro : [])
                .map((f) => f?.id).filter(Boolean),
            );
            const nuovi = (Array.isArray(dati?.feedbackMacro) ? dati.feedbackMacro : [])
              .filter((f) => f?.id && !idsServer.has(f.id));
            for (const feedback of nuovi) {
              const payload = { tipo: 'feedback-macro', schedaId: voce.schedaId, feedbackId: feedback.id };
              if (!(await avvisaCoach(payload, voce.clienteId))) {
                accoda({ tipo: 'notifica-coach', clienteId: voce.clienteId, tipoEvento: 'feedback-macro', schedaId: voce.schedaId, feedbackId: feedback.id });
              }
            }
          }
        }
      } else if (voce.tipo === 'check-coach') {
        // Peso inserito dal coach nella HOME del cliente: stessa
        // rotta online, peso già letto e nessuna notifica al coach.
        try {
          const risposta = await fetchAutenticata('/api/coach/home-cliente/peso', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clienteId: voce.clienteId, peso: voce.peso, id: voce.id }),
          }, { userId: voce.accountId, riprovaServer: true });
          if (!risposta.ok) {
            error = erroreConStato('Sincronizzazione peso coach non riuscita', risposta.status);
          }
        } catch (e) {
          error = /altro account/i.test(e?.message || '') ? erroreConStato(e.message, 403) : e;
        }
      } else if (voce.tipo === 'messaggio-coach-home') {
        // Messaggio scritto dal coach nella HOME del cliente: stessa
        // rotta idempotente del pannello, autore coach e banner al
        // cliente. La chiave stabile evita doppioni a ogni riprova.
        try {
          const risposta = await fetchAutenticata('/api/coach/messaggio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              clienteId: voce.clienteId,
              testo: voce.testo,
              chiaveIdempotenza: voce.chiaveIdempotenza,
            }),
          }, { userId: voce.accountId, riprovaServer: true, timeoutMs: 15000 });
          if (!risposta.ok) {
            const datiErrore = risposta.status === 409
              ? await risposta.json().catch(() => ({}))
              : {};
            // 409 definitivo (chiave riusata per altro testo) va in
            // quarantena; invio ancora in corso si riprova più tardi.
            error = risposta.status === 409 && datiErrore.motivo === 'invio-in-corso'
              ? erroreConStato('Invio messaggio coach ancora in corso', 503)
              : erroreConStato('Sincronizzazione messaggio coach non riuscita', risposta.status);
          }
        } catch (e) {
          error = /altro account/i.test(e?.message || '') ? erroreConStato(e.message, 403) : e;
        }
      } else if (voce.tipo === 'check') {
        ({ error } = await supabase.from('checks').insert({ id: voce.id, cliente_id: voce.clienteId, peso: voce.peso, note: null }));
        if (error && /duplicate|already exists/i.test(error.message || '')) error = null; // già inviato
        if (!error && voce.clienteId) {
          if (!(await avvisaCoach({ tipo: 'peso', riferimentoId: voce.id }, voce.clienteId))) {
            accoda({ tipo: 'notifica-coach', clienteId: voce.clienteId, tipoEvento: 'peso', riferimentoId: voce.id });
          }
        }
      } else if (voce.tipo === 'messaggio') {
        // Vecchia voce oltre 1500: non puo piu essere accettata dal
        // database e non deve bloccare per sempre tutta la coda.
        if (!messaggioChatValido(voce.testo)) error = erroreConStato('Messaggio oltre il limite consentito', 422);
        else ({ error } = await supabase.from('messaggi').insert({ id: voce.id, cliente_id: voce.clienteId, autore: voce.autore || 'cliente', testo: String(voce.testo).trim() }));
        if (error && /duplicate|already exists/i.test(error.message || '')) error = null;
        if (!error && messaggioChatValido(voce.testo) && voce.clienteId && (voce.autore || 'cliente') === 'cliente') {
          if (!(await avvisaCoach({ tipo: 'messaggio', riferimentoId: voce.id }, voce.clienteId))) {
            accoda({ tipo: 'notifica-coach', clienteId: voce.clienteId, tipoEvento: 'messaggio', riferimentoId: voce.id });
          }
        }
      } else if (voce.tipo === 'notifica-coach') {
        const consegnata = await avvisaCoach({
          tipo: voce.tipoEvento,
          riferimentoId: voce.riferimentoId,
          schedaId: voce.schedaId,
          feedbackId: voce.feedbackId,
        }, voce.clienteId);
        if (!consegnata) {
          // Un banner che non parte non deve bloccare le modifiche
          // dati dietro di lui in coda: si rimanda in fondo una
          // volta per giro di sincronizzazione, poi resta in attesa
          // del prossimo giro (online/60s) senza perdere nulla.
          if (notificheTentate.has(voce.id)) {
            error = new Error('Notifica coach non consegnata');
          } else {
            notificheTentate.add(voce.id);
            rimandaNotifica = true;
          }
        }
      } else if (voce.tipo === 'messaggi-letti') {
        try {
          // Fetch autenticata condivisa con recupero 401: una voce
          // di un altro account viene rifiutata senza bloccare la
          // coda, un token ruotato non la lascia pendente.
          const risposta = await fetchAutenticata('/api/cliente/messaggi-letti', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: voce.ids || [] }),
          }, { userId: voce.clienteId, riprovaServer: true });
          if (!risposta.ok) {
            error = erroreConStato('Sincronizzazione messaggi letti non riuscita', risposta.status);
          }
        } catch (e) {
          // Sessione di un altro account: quarantena. Altri
          // errori auth/rete: resta in coda per il prossimo giro.
          error = /altro account/i.test(e?.message || '') ? erroreConStato(e.message, 403) : e;
        }
      } else if (!TIPI_CODA_OFFLINE.has(voce.tipo)) {
        error = erroreConStato(`Tipo di modifica offline non riconosciuto: ${voce.tipo || 'senza tipo'}`, 422);
      }
      if (error) {
        // Notifiche coach: percorso separato invariato, mai in
        // quarantena da qui (rimandata in fondo una volta per giro).
        if (voce.tipo !== 'notifica-coach' && errorePermanenteCoda(error)) {
          if (sincronizzazioneSospesa) break;
          const spostata = spostaVoceInQuarantena(leggiCoda(), leggiQuarantena(), voce, error);
          // Prima la quarantena, poi la coda: se la memoria è piena
          // la voce resta in coda, mai persa tra le due scritture.
          if (!scriviQuarantena(spostata.quarantena)) break;
          if (!scriviCoda(spostata.coda)) break;
          quarantinate += 1;
          mostraAvviso(TESTO_QUARANTENA_CODA_OFFLINE, 'errore');
          coda = leggiCoda();
          continue;
        }
        break;
      }
      if (rimandaNotifica) {
        if (sincronizzazioneSospesa) break;
        const restanti = leggiCoda().filter((v) => v.id !== voce.id);
        coda = [...restanti, voce];
        if (!scriviCoda(coda)) break;
        continue;
      }
      inviate += 1;
      if (sincronizzazioneSospesa) break;
      coda = leggiCoda().filter((v) => v.id !== voce.id);
      if (!scriviCoda(coda)) break;
    }
  } catch {
    // Rete caduta durante la sync: la coda resta com'è.
  }
  return { inviate, pendenti: pendentiOffline(), quarantena: quarantenaOffline(), quarantinate };
}

// Logout: via snapshot, coda, stati locali con dati personali e cache
// delle pagine. Restano le risorse pubbliche (logo, icone), che il
// service worker ricarica da solo, e le chiavi dei già letti:
// messaggi-coach-visti:<clienteId> (solo id), coach-letti-dispositivo
// (solo id chat/check), novita-clienti-viste (solo date per cliente),
// macro-feedback-visti e macro-anteprima-visti (solo conteggi per
// cliente). Non contengono testi né nomi e servono a non far
// ricomparire anteprime/notifiche già lette al nuovo accesso; prima
// venivano cancellate al logout e l'anteprima macro del coach
// ricompariva a ogni accesso. Resta anche ordinamento-clienti (ultimo
// ordine clienti selezionato dal coach: iscrizione/nome/check), così
// al rientro dopo il logout il pannello riapre con lo stesso ordine.
// Restano anche notifiche-campanella:<clienteId> (scelta
// attive/disattivate per account) e notifiche-dispositivo-id (id
// casuale del dispositivo): impostazione persistente
// account+dispositivo, salvata anche sul server in
// notifiche_dispositivi. Cancellarle al logout farebbe risultare
// le notifiche azzerate al rientro.
export async function cancellaCachePersonale() {
  if (!disponibile()) return;
  const chiaviPersonali = [
    'messaggi-coach-visti', 'tendine-coach',
    'app-clienti-coaching-programma-copiato',
  ];
  try {
    Object.keys(window.localStorage)
      .filter((k) => !k.startsWith('notifiche-campanella:') && k !== 'notifiche-dispositivo-id'
        && (k.startsWith(PREFISSO) || k.startsWith('generatore-stato:') || k.startsWith('calcolatrice-stato:') || k.startsWith('generatore-unico-stato:') || chiaviPersonali.includes(k)))
      .forEach((k) => window.localStorage.removeItem(k));
    Object.keys(window.sessionStorage)
      .filter((k) => k.startsWith('calcolatrice-database:') || k.startsWith('generatore-unico-database:'))
      .forEach((k) => window.sessionStorage.removeItem(k));
  } catch { /* storage non accessibile */ }
  try {
    if ('caches' in window) {
      const nomi = await caches.keys();
      await Promise.all(nomi.filter((n) => n.startsWith('vincenzo-app-')).map((n) => caches.delete(n)));
    }
  } catch { /* Cache API non disponibile */ }
}
