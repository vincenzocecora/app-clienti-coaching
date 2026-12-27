// Test calendario appuntamenti COACH: titolo rinominato, tasto
// calendario a sinistra, swipe mese-mese, click data -> elenco giorno
// orario a sinistra con scroll 30 minuti diretto sul tasto come
// nella barra di aggiunta, destra
// tasto calendario cerchietto (spostamento calendario base con elenco del
// giorno, orario a sinistra) e tasto X elimina con conferma sul
// posto; aggiungi senza selezione giorno sotto (cliente aggiunto
// nel giorno selezionato sopra) con ricerca libera/suggerimenti
// (anche clienti senza programmazione, solo calendario), ricerca
// nome + orario preset 09:00 + tasto + stretto affiancati,
// carattere piccolo, scroll orari 30 minuti direttamente sul
// tasto orario,
// sincronizzazione prossimoCheck sulla programmazione più recente e
// avviso solo-coach se il promemoria è già stato inviato (nessun
// messaggio automatico di correzione), associazione manuale del
// nome inserito a un cliente dell'elenco con sync scheda.
// Pull-refresh: calendario aperto resta aperto, stesso mese e
// stesso giorno selezionato dopo il ricaricamento pagina.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  appuntamentiAttiviCalendario, appuntamentiCalendario, appuntamentoPassato, celleMese, clientiCalendario, dataIsoValida,
  nomeCalendarioValido, normalizzaNomeCalendario, ombreCalendario, oraMezzoraValida, oraValida, ORARI_MEZZORA, promemoriaGiaInviato,
  suggerimentiClientiCalendario, spostaMese,
} from '../lib/calendario-coach.js';
import {
  avviaSpostamentoCalendario, cambiaMeseSpostamento,
  normalizzaOraCalendario, salvaAppuntamentoCalendarioCoach, toccoGiornoSpostamento,
} from '../lib/calendario-coach-percorso.js';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const calendario = readFileSync(new URL('components/CalendarioCoach.js', radice), 'utf8');
const percorso = readFileSync(new URL('lib/calendario-coach-percorso.js', radice), 'utf8');
const pullRefresh = readFileSync(new URL('components/PullRefresh.js', radice), 'utf8');
const refreshPagina = readFileSync(new URL('lib/refresh-pagina.js', radice), 'utf8');
const migrazione = readFileSync(new URL('supabase/migrations-storiche/20261218_calendario_coach_senza_scheda.sql', radice), 'utf8');
const migrazioneNome = readFileSync(new URL('supabase/migrations-storiche/20261218_calendario_nome_non_registrato.sql', radice), 'utf8');
const schema = readFileSync(new URL('supabase/schema.sql', radice), 'utf8');
const migrazioneSync = readFileSync(new URL('supabase/migrations-storiche/20261221_sync_check_editor_calendario.sql', radice), 'utf8');
const editor = readFileSync(new URL('app/coach/scheda/[id]/page.js', radice), 'utf8');
const migrazioneStorico = readFileSync(new URL('supabase/migrations-storiche/20261222_storico_appuntamenti_calendario_coach.sql', radice), 'utf8');
const migrazioneFixNome = readFileSync(new URL('supabase/migrations-storiche/20261222_fix_nome_ambiguo_ombra.sql', radice), 'utf8');
const migrazioneOmbraPassata = readFileSync(new URL('supabase/migrations-storiche/20261222_ombra_solo_appuntamento_passato.sql', radice), 'utf8');
assert.ok(migrazioneFixNome.includes('v_nome text') && migrazioneFixNome.includes('trim(p.nome)') && !migrazioneFixNome.includes('trim(nome)'), 'fix 42702 nome ambiguo');

// Barra: COACH (non più PANNELLO COACH), tasto calendario a sinistra.
assert.ok(!coach.includes('>PANNELLO COACH</h1>'), 'titolo rinominato COACH');
assert.ok(coach.includes('>COACH</h1>'));
assert.ok(coach.indexOf('aria-label="Calendario appuntamenti"') < coach.indexOf('>COACH</h1>'), 'tasto calendario a sinistra della scritta');
assert.ok(coach.includes('aria-expanded={calendarioAperto}'));
assert.ok(coach.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa"><div className="tendina-barra-coach-contenuto">{calendarioMontato && <CalendarioCoach clienti={clienti} schede={schede} appuntamentiSenzaScheda={appuntamentiSenzaScheda} storicoAppuntamenti={storicoAppuntamenti} ombreCancellate={ombreCancellate} promemoriaInviati={promemoriaInviati} onSalvaCheck={salvaCheckCalendario} onAssociaCheck={associaCheckCalendario} onEliminaOmbra={eliminaOmbraCalendario} />}</div></Tendina>'), 'calendario si apre sotto la barra');

// Sincronizzazione: scrive prossimoCheck sulla scheda, verifica il
// ritorno e aggiorna lo stato locale; elimina azzera data+orario.
assert.ok(percorso.includes('dati: { ...(scheda.dati || {}), prossimoCheck }'), 'sync prossimoCheck nel servizio unico');
assert.ok(percorso.includes('dataSalvata(salvato.data) !== prossimoCheck.data'), 'verifica ritorno scheda normalizzata');
assert.ok(calendario.includes("onSalvaCheck(appuntamento, { data: '', ora: '' })"), 'elimina rimuove data check dalla programmazione o dal calendario');
assert.ok(coach.includes(".from('appuntamenti_calendario_coach')"), 'senza programmazione: tabella solo-calendario');
assert.ok(percorso.includes("onConflict: 'cliente_id'"), 'un solo appuntamento solo-calendario per cliente');
assert.ok(percorso.includes('Appuntamento salvato nel calendario (cliente senza programmazione).'));
assert.ok(!coach.includes('Cliente senza programmazione: crea prima una scheda.'), 'nessuna scheda creata/forzata per il calendario');
assert.ok(percorso.includes('nome_calendario: nomeManuale'), 'nome non presente salvato solo calendario');
assert.ok(percorso.includes('cliente_id: null'), 'nessun profilo creato per il nome manuale');
assert.ok(percorso.includes("eq('nome_normalizzato', normalizzaNomeCalendario(nomeManuale))"), 'omonimo manuale aggiornato, non duplicato');

// Swipe dito mese-mese + frecce, click data, elenco orario a sinistra.
assert.ok(calendario.includes('useSwipeMese(cambiaMese)'), 'swipe mese unico coach');
assert.ok(!calendario.includes('useSwipeMese(spostaPopupMese)'), 'niente secondo swipe pop-up');
assert.ok(calendario.includes("touchAction: 'pan-y'"), 'scroll verticale libero durante swipe');
assert.ok(calendario.includes('swipeMese.clickBloccato()'), 'click dopo swipe non seleziona giorno');
assert.ok(calendario.includes('setGiornoSel(iso);'), 'click data seleziona il giorno');
assert.ok(calendario.indexOf('testo={oraLocale[a.cliente.id]') < calendario.indexOf('{nomeCliente(a.cliente)}</span>'), 'orario a sinistra del cliente');

// Pull-to-refresh nella zona calendario: la card non lo blocca
// più; restano esclusi solo tasti orario (scroll verticale sul
// tasto) ed elenchi interni scorrevoli. Lo
// swipe mese-mese orizzontale non lo attiva (serve gesto
// verticale dominante dalla cima), scroll pagina invariato.
assert.ok(calendario.includes('<div className="card calendario-coach">'), 'pull-refresh attivo sulla zona calendario');
assert.ok(!calendario.includes('<div className="card calendario-coach" data-no-pull-refresh>'), 'card calendario non blocca il pull-refresh');
assert.ok(pullRefresh.includes("closest('input, textarea, [data-rotella-peso], [data-rotella-timer], [data-no-pull-refresh], [data-popup-sul-posto], [data-popup-centrale=\"1\"], .popup-centrale')"), 'pull-refresh rispetta zone escluse e pop-up centrali');
assert.ok(pullRefresh.includes('Math.abs(dy) > Math.abs(dx)'), 'pull-refresh solo gesto verticale dominante, swipe mese libero');
assert.ok(calendario.includes("aria-label={etichetta || \"Orario check"), 'tasto orario presente');
assert.ok(calendario.slice(calendario.indexOf('function TastoOrarioScroll'), calendario.indexOf('// Calendario appuntamenti')).includes('data-no-pull-refresh'), 'scroll orario sul tasto senza pull-refresh');
assert.ok(calendario.includes("maxHeight: 260, overflowY: 'auto'"), 'elenchi interni scorrevoli presenti');
assert.ok(!calendario.includes('Cambia data appuntamento'), 'pop-up cambia data eliminato');

// Pull-refresh con calendario aperto: prima del reload si salvano
// apertura, mese visualizzato e giorno selezionato in
// sessionStorage; al rientro si ripristinano una sola volta e le
// chiavi vengono cancellate. Se era chiuso, nessuna riapertura e
// nessuna vista vecchia da ripristinare.
assert.ok(coach.includes("const CHIAVE_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-aperto';"));
assert.ok(coach.includes("window.sessionStorage.getItem(CHIAVE_CALENDARIO_PULL_REFRESH) === '1'"), 'riapre solo se era aperto prima del pull-refresh');
assert.ok(coach.includes('window.sessionStorage.removeItem(CHIAVE_CALENDARIO_PULL_REFRESH);'), 'stato apertura consumato una sola volta');
assert.ok(coach.includes('if (riapri) { setPromemoriaPesoAperto(false); setCalendarioAperto(true); }'), 'calendario resta aperto dopo pull-refresh, mai entrambe le tendine');
assert.ok(coach.includes('else window.sessionStorage.removeItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);'), 'chiuso prima del refresh: nessuna vista vecchia');
assert.ok(coach.includes("window.addEventListener('prima-pull-refresh', salvaCalendario);"), 'salva apertura prima del reload');
assert.ok(coach.includes("if (calendarioAperto) window.sessionStorage.setItem(CHIAVE_CALENDARIO_PULL_REFRESH, '1');"));
assert.ok(calendario.includes('CHIAVE_VISTA_CALENDARIO_PULL_REFRESH') && readFileSync(new URL('lib/calendario-coach.js', radice), 'utf8').includes("export const CHIAVE_VISTA_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-vista';"), 'chiave vista definizione unica in lib');
assert.ok(calendario.includes("window.addEventListener('prima-pull-refresh', salvaVista);"), 'salva vista prima del reload');
assert.ok(calendario.includes('anno: meseVista.anno,'), 'mese visualizzato salvato');
assert.ok(calendario.includes('mese: meseVista.mese,'));
assert.ok(calendario.includes('giorno: giornoSel,'), 'giorno selezionato salvato');
assert.ok(calendario.includes('window.sessionStorage.removeItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);'), 'vista consumata una sola volta');
assert.ok(calendario.includes('dataIsoValida(vista?.giorno)'), 'giorno ripristinato solo se valido');
assert.ok(calendario.includes('eta <= 30 * 60 * 1000'), 'vista vecchia non ripristinata');
assert.ok(calendario.includes('setMeseVista({ anno: vista.anno, mese: vista.mese });'), 'stesso mese dopo pull-refresh');
assert.ok(calendario.includes('setGiornoSel(vista.giorno);'), 'stesso giorno dopo pull-refresh');
assert.ok(pullRefresh.includes('ricaricaPaginaDopoSalvataggi({ ritardoMinimo: 250 })'), 'pull-refresh ricarica dopo i salvataggi in attesa');
assert.ok(refreshPagina.includes("window.dispatchEvent(new CustomEvent('prima-pull-refresh'"), 'evento salvataggio prima del reload');
assert.ok(refreshPagina.indexOf("window.dispatchEvent(new CustomEvent('prima-pull-refresh'") < refreshPagina.indexOf('window.location.reload()'), 'salvataggio prima del reload effettivo');

// Appuntamenti segnati: scroll orario direttamente sul tasto,
// uguale alla barra di aggiunta (stesso componente, 30 minuti per
// scatto, salvataggio/switch cliente dopo 5 secondi dall'ultimo
// cambio orario); destra tasto calendario
// con cerchietto (modalità spostamento calendario base) e tasto X con piccolo
// conferma Elimina/Annulla sulla stessa riga (Punto 3).
assert.ok(calendario.includes('aria-label={`Modifica orario ${nomeCliente(a.cliente)}`}'), 'pop-up orario fissato sul posto');
assert.equal(calendario.split('<TastoOrarioScroll').length - 1, 1, 'scroll solo nuovo appuntamento');
assert.ok(!calendario.includes('RotellaOrario'), 'niente rotella separata appuntamenti fissati');
assert.ok(calendario.includes('cambiaOraFissata(a, ora)'), 'pop-up fissato modifica diretta');
assert.ok(!calendario.includes('5000'), 'niente timer 5 secondi cambio orario'); assert.ok(calendario.includes('popupOra'), 'pop-up orario sul posto elenco');
assert.ok(!calendario.includes('setTimeout(() => eseguiSalvaOra(id), 450)'), 'vecchia attesa 450 ms rimossa');
assert.ok(calendario.includes('salva(inAttesa.appuntamento, inAttesa.appuntamento.data, inAttesa.ora)'), 'ultimo orario sincronizza scheda/calendario');
assert.ok(calendario.includes('annullaOraInAttesa(appuntamento.cliente.id)'), 'elimina annulla salvataggio orario in attesa');
assert.ok(calendario.includes('const ora = await completaOraInAttesa(a)'), 'cambia data completa prima orario in attesa');
assert.ok(calendario.includes('aria-label={`Cambia data ${nomeCliente(a.cliente)}`}'), 'tasto calendario destra');
assert.ok(calendario.includes("position: 'absolute', top: 3, right: 3"), 'cerchietto in alto a destra sul tasto calendario');
assert.ok(calendario.includes('aria-label={`Elimina appuntamento ${nomeCliente(a.cliente)}`}'), 'tasto X elimina destra');
assert.ok(calendario.includes('<TastoX\n                suBordeaux'), '× appuntamento componente unico bianco su bordeaux (Punto 20)');
assert.ok(!calendario.includes('role="alertdialog"'), 'niente pop-up eliminazione');
assert.ok((calendario.match(/<PopupSulPosto/g) || []).length === 1, 'solo pop-up orario con regola unica sopra tutto');
assert.equal((calendario.match(/<ConfermaEliminaRiga/g) || []).length, 2, 'appuntamento e ombra: Elimina/Annulla sulla riga');
assert.ok(calendario.includes('ancora={popupOra.elemento}'), 'pop-up orario ancorato al tasto ora');
assert.ok(!calendario.includes("window.addEventListener('scroll', chiudi, true)"), 'pop-up resta attaccato allo scroll');
assert.ok(!calendario.includes('Rimuovere appuntamento?'), 'vecchio titolo pop-up eliminato');
assert.ok(calendario.includes('onElimina={() => elimina(a)}'), 'Elimina sulla riga appuntamento');
assert.ok(!calendario.includes('Rimuovi'), 'vecchia dicitura Rimuovi eliminata');
assert.ok(!calendario.includes('>Modifica</button>'), 'niente menu Modifica sotto la riga');
assert.ok(!calendario.includes('type="time"'), 'niente campo orario libero');

// Spostamento sul calendario base, pop-up Cambia data eliminato:
// icona attiva modalità, primo tocco giorno lista, secondo stesso
// giorno salva sync/ombra ed esce, giorno diverso riparte, annulla
// chiaro, swipe/frecce azzerano giorno pronto.
assert.ok(!calendario.includes('popupData') && !calendario.includes('createPortal'), 'pop-up cambia data e codice relativo eliminati');
assert.ok(calendario.includes('const [spostamento, setSpostamento] = useState(null)'), 'modalità spostamento calendario base');
assert.ok(calendario.includes('setSpostamento(avviaSpostamentoCalendario({ ...a, ora }))'), 'icona attiva modalità nessun giorno pronto');
assert.ok(calendario.includes('const tocco = toccoGiornoSpostamento(spostamento, iso);'), 'macchina stati unica primo/secondo tocco');
assert.ok(calendario.includes("salva(spostamento.appuntamento, tocco.data, spostamento.appuntamento.ora || '', () => setSpostamento(null))"), 'secondo tocco salva sync/ombra ed esce modalità');
assert.ok(calendario.includes('>Annulla spostamento</button>'), 'annulla modalità chiaro');
assert.ok(calendario.includes('setSpostamento((v) => cambiaMeseSpostamento(v));'), 'cambio mese azzera giorno pronto');
assert.ok(calendario.includes("boxShadow: spostamento?.dataPronta === iso ? 'inset 0 0 0 2px #fff'"), 'stato primo tocco visibile (bordo inset audit B5/B9)');
assert.ok(calendario.includes('tocca di nuovo per spostare qui'), 'stato primo tocco dichiarato');
assert.ok(calendario.includes('} finally {') && calendario.includes('setErrore(esito?.messaggio'), 'salvataggio sbloccato ed errore specifico visibile');

// Aggiungi: nessuna selezione giorno sotto, cliente aggiunto nel
// giorno selezionato sopra; ricerca nome + orario preset 09:00 +
// tasto + stretto affiancati, carattere piccolo, scroll orari
// 30 minuti direttamente sul tasto orario (niente tendina).
assert.ok(!calendario.includes('>Aggiungi appuntamento</h4>'), 'titolo Aggiungi appuntamento eliminato');
assert.ok(calendario.includes('ariaLabel="Cliente"'));
assert.ok(!calendario.includes('aria-label="Data check"'), 'eliminata selezione giorno sotto');
assert.ok(!calendario.includes('type="date"'), 'niente campo data sotto');
assert.ok(calendario.includes('salva(voce, giornoSel, aggiunta.ora'), 'cliente aggiunto nel giorno selezionato sopra');
assert.ok(!calendario.includes('Nel giorno selezionato sopra:'), 'diciture grigie eliminate');
assert.ok(calendario.includes("ora: '09:00'"), 'orario preimpostato 09:00');
assert.ok(calendario.includes('function TastoOrarioScroll'), 'scroll direttamente sul tasto orario');
assert.ok(calendario.includes("addEventListener('touchmove'"), 'scroll dito sul tasto');
assert.ok(calendario.includes("addEventListener('wheel'"), 'scroll rotella mouse sul tasto');
assert.ok(calendario.includes("touchAction: 'none'"), 'scroll sul tasto senza muovere la pagina');
assert.ok(!calendario.includes('rotellaNuova'), 'niente rotella/tendina separata per il nuovo orario');
assert.ok(calendario.includes("import CampoRicerca from './CampoRicerca';"), 'Punto 12: ricerca cliente campo unico font 13 h31');
assert.ok(calendario.includes("height: 28, minHeight: 28, minWidth: 58"), 'tasto orario piccolo affiancato');
assert.ok(calendario.includes("fontSize: 13, fontWeight: 800, padding: '2px 6px'"), 'carattere orario piccolo');
assert.ok(calendario.includes('aria-label="Aggiungi appuntamento"'));
assert.ok(calendario.includes("width: 36, minWidth: 36, maxWidth: 36, height: 32"), 'tasto + stretto stessa altezza della riga');
assert.ok(calendario.includes('>+</button>'), 'Aggiungi rinominato +');
assert.ok(!calendario.includes('>Aggiungi</button>'));
assert.ok(calendario.indexOf('ariaLabel="Cliente"') < calendario.indexOf('<TastoOrarioScroll'), 'ricerca nome prima dell\'orario');
assert.ok(calendario.indexOf('<TastoOrarioScroll') < calendario.indexOf('aria-label="Aggiungi appuntamento"'), 'tasto + a destra di ricerca e orario');
assert.ok(!calendario.includes('Con scheda si sincronizza con il Prossimo check; senza programmazione o non registrato resta solo nel calendario.'), 'dicitura grigia finale eliminata');

// Ricerca libera aggiungi: scrittura libera, suggerimenti sotto con
// stato scheda/senza programmazione, niente più select.
assert.ok(calendario.includes('placeholder="Cerca o scrivi nome…"'), 'Punto 12: formula unica, nome manuale resta possibile');
assert.ok(calendario.includes('<CampoRicerca'), 'Punto 12: campo ricerca unico h31');
assert.ok(calendario.includes('solo nel calendario'), 'inserimento nome non presente solo calendario');
assert.ok(calendario.includes('omonimo non registrato'));
assert.ok(calendario.includes('se si registra con lo stesso nome e cognome, l’appuntamento si associa al suo profilo'));
assert.ok(calendario.includes('suggerimentiClientiCalendario(vociClienti, aggiunta.testo)'), 'suggerimenti man mano che scrive');
assert.ok(calendario.includes('Scheda presente · sincronizza Prossimo check'));
assert.ok(calendario.includes('Senza programmazione · solo calendario'));
assert.ok(calendario.includes('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'));
assert.ok(!calendario.includes('<select'), 'niente select cliente');

// Avviso solo-coach promemoria già inviato nel menu modifica/elimina,
// nessun messaggio automatico di correzione.
assert.ok(calendario.includes('Avviso solo coach: promemoria già inviato'));
assert.ok(calendario.includes('avvisa tu il cliente in chat: nessun messaggio automatico.'));
assert.ok(calendario.includes('promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data)'));
assert.ok(coach.includes(".from('promemoria_check_log')"), 'avviso dal log promemoria');
assert.ok(coach.includes("chiave.startsWith('promemoria-check:')"), 'fallback avviso dai messaggi chat');
const salvaCalendario = coach.slice(coach.indexOf('const salvaCheckCalendario'), coach.indexOf('if (caricamento)'));
assert.ok(!salvaCalendario.includes("from('messaggi')"), 'modifica/elimina check: nessun messaggio automatico');

// Migrazione: tabella solo-calendario coach-only con GRANT
// authenticated+service_role, lettura coach del log promemoria.
assert.ok(migrazione.includes('create table if not exists public.appuntamenti_calendario_coach'));
assert.ok(migrazione.includes('cliente_id uuid primary key references public.profiles(id) on delete cascade'));
assert.ok(migrazione.includes('enable row level security'));
assert.ok(migrazione.includes('using (public.is_coach())'));
assert.ok(migrazione.includes('grant select, insert, update, delete on public.appuntamenti_calendario_coach to authenticated;'));
assert.ok(migrazione.includes('grant select, insert, update, delete on public.appuntamenti_calendario_coach to service_role;'));
assert.ok(migrazione.includes('create policy "promemoria log lettura coach"'));
assert.ok(migrazione.includes('grant select on public.promemoria_check_log to authenticated;'));
assert.ok(schema.includes('create table if not exists public.appuntamenti_calendario_coach'));
assert.ok(schema.includes('create policy "promemoria log lettura coach"'));

// Migrazione nome non registrato: cliente_id nullable, nome
// manuale unico normalizzato, trigger associazione registrazione
// senza ambiguità omonimi, GRANT authenticated+service_role.
assert.ok(migrazioneNome.includes('add column if not exists nome_calendario text'));
assert.ok(migrazioneNome.includes('alter column cliente_id drop not null'));
assert.ok(migrazioneNome.includes('appuntamenti_calendario_coach_nome_uidx'));
assert.ok(migrazioneNome.includes('create trigger associa_appuntamento_calendario_registrazione'));
assert.ok(migrazioneNome.includes('after insert or update of nome, ruolo, stato on public.profiles'));
assert.ok(migrazioneNome.includes('Omonimo già registrato: ambiguo, non associare in automatico.'));
assert.ok(migrazioneNome.includes('grant select, insert, update, delete on public.appuntamenti_calendario_coach to authenticated;'));
assert.ok(migrazioneNome.includes('grant select, insert, update, delete on public.appuntamenti_calendario_coach to service_role;'));
assert.ok(schema.includes('nome_calendario text'));
assert.ok(schema.includes('nome_normalizzato text generated always'));

// Logica pura: mese, celle lunedì-domenica, validazioni.
assert.deepEqual(spostaMese(2026, 11, 1), { anno: 2027, mese: 0 });
assert.deepEqual(spostaMese(2027, 0, -1), { anno: 2026, mese: 11 });
const dicembre = celleMese(2026, 11); // 1 dicembre 2026 = martedì
assert.equal(dicembre[0], null);
assert.equal(dicembre[1], '2026-12-01');
assert.equal(dicembre.at(-1), '2026-12-31');
assert.ok(dataIsoValida('2026-12-19'));
assert.ok(!dataIsoValida('2026-02-30'));
assert.ok(!dataIsoValida('19-12-2026'));
assert.ok(oraValida('09:30'));
assert.ok(!oraValida('24:00'));
assert.ok(!oraValida(''));
assert.equal(ORARI_MEZZORA.length, 29); assert.equal(ORARI_MEZZORA[0], '07:00'); assert.equal(ORARI_MEZZORA[28], '21:00');
assert.deepEqual(ORARI_MEZZORA.slice(4, 8), ['09:00', '09:30', '10:00', '10:30'], 'intervalli 30 minuti');
assert.ok(oraMezzoraValida('10:30'));
assert.ok(!oraMezzoraValida('10:15'));

// Appuntamenti: solo programmazione più recente non cestinata,
// clienti cestinati esclusi, ordine data/orario/nome.
const clienti = [
  { id: 'c1', ruolo: 'cliente', stato: 'approved', nome: 'Mario' },
  { id: 'c2', ruolo: 'cliente', stato: 'approved', nome: 'Anna' },
  { id: 'c3', ruolo: 'cliente', stato: 'trashed:approved', nome: 'Cestinato' },
  { id: 'coach', ruolo: 'coach', stato: 'approved', nome: 'Coach' },
];
const schede = [
  { id: 's1-vecchia', cliente_id: 'c1', created_at: '2026-11-01', dati: { dataScheda: '2026-11-01', prossimoCheck: { data: '2026-12-20', ora: '10:00' } } },
  { id: 's1-nuova', cliente_id: 'c1', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '11:00' } } },
  { id: 's1-cestino', cliente_id: 'c1', created_at: '2026-12-10', dati: { dataScheda: '2026-12-10', cestinata: true, prossimoCheck: { data: '2026-12-25', ora: '09:00' } } },
  { id: 's2', cliente_id: 'c2', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '09:00' } } },
  { id: 's3', cliente_id: 'c3', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '08:00' } } },
];
const appuntamenti = appuntamentiCalendario(clienti, schede);
assert.deepEqual(appuntamenti.map((a) => [a.cliente.nome, a.data, a.ora, a.scheda.id]), [
  ['Anna', '2026-12-19', '09:00', 's2'],
  ['Mario', '2026-12-19', '11:00', 's1-nuova'],
]);

// Senza programmazione: appuntamento solo-calendario nell'elenco,
// clienti in attesa/cestinati esclusi dai suggerimenti, scheda
// creata dopo assorbe la riga solo-calendario senza doppioni.
const clientiRicerca = [
  ...clienti,
  { id: 'c4', ruolo: 'cliente', stato: 'approved', nome: 'Marco Bianchi', email: 'marco@example.it' },
  { id: 'c5', ruolo: 'cliente', stato: 'disabled', nome: 'Maria Verdi' },
  { id: 'c6', ruolo: 'cliente', stato: 'pending', nome: 'Marina Attesa' },
];
const senzaScheda = [
  { cliente_id: 'c4', data_check: '2026-12-19', ora_check: '10:30' },
  { cliente_id: 'c1', data_check: '2026-12-21', ora_check: '08:00' }, // scheda con check vince
];
const voci = clientiCalendario(clientiRicerca, schede, senzaScheda);
assert.deepEqual(voci.map((v) => v.cliente.id), ['c2', 'c4', 'c5', 'c1'], 'approvati/disattivati con e senza scheda, niente pending/cestinati/coach');
assert.equal(voci.find((v) => v.cliente.id === 'c4').scheda, null);
assert.equal(voci.find((v) => v.cliente.id === 'c4').data, '2026-12-19');
assert.equal(voci.find((v) => v.cliente.id === 'c1').data, '2026-12-19', 'prossimoCheck scheda vince sulla vecchia riga solo-calendario');
const conSenza = appuntamentiCalendario(clientiRicerca, schede, senzaScheda);
assert.deepEqual(conSenza.map((a) => [a.cliente.nome, a.ora]), [
  ['Anna', '09:00'], ['Marco Bianchi', '10:30'], ['Mario', '11:00'],
]);
assert.equal(conSenza.find((a) => a.cliente.id === 'c4').scheda, null, 'senza programmazione resta solo calendario');
// Scheda nuova senza prossimoCheck + vecchia riga solo-calendario:
// si mostra la riga e il salvataggio la assorbe nella scheda.
const schedaNuovaVuota = [{ id: 's4', cliente_id: 'c4', created_at: '2026-12-18', dati: { dataScheda: '2026-12-18', prossimoCheck: { data: '', ora: '' } } }];
const voceAssorbita = clientiCalendario(clientiRicerca, schedaNuovaVuota, senzaScheda).find((v) => v.cliente.id === 'c4');
assert.equal(voceAssorbita.scheda.id, 's4');
assert.equal(voceAssorbita.data, '2026-12-19');
assert.ok(voceAssorbita.appuntamentoSenzaScheda, 'riga solo-calendario da assorbire/rimuovere al salvataggio');

// Suggerimenti: scrittura libera, accenti ignorati, inizio nome prima.
assert.deepEqual(suggerimentiClientiCalendario(voci, '').length, 0);
assert.deepEqual(
  suggerimentiClientiCalendario(voci, 'mar').map((v) => v.cliente.nome),
  ['Marco Bianchi', 'Maria Verdi', 'Mario'],
);
assert.deepEqual(
  suggerimentiClientiCalendario(voci, 'bianchi').map((v) => v.cliente.nome),
  ['Marco Bianchi'],
);
assert.deepEqual(suggerimentiClientiCalendario(voci, 'zzz'), []);

// Nome non presente: nome+cognome obbligatori, normalizzazione
// accenti/spazi per associazione registrazione, voce solo
// calendario nell'elenco e nei suggerimenti, omonimo registrato
// resta distinto dalla riga manuale.
assert.equal(nomeCalendarioValido('  Luca   Bianchi '), 'Luca Bianchi');
assert.equal(nomeCalendarioValido('Luca'), '');
assert.equal(normalizzaNomeCalendario('José  D’Angelo'), 'jose d angelo');
const manuali = [
  { id: 'm1', cliente_id: null, nome_calendario: 'Luca Bianchi', nome_normalizzato: 'luca bianchi', data_check: '2026-12-19', ora_check: '12:00' },
  { id: 'm2', cliente_id: null, nome_calendario: 'Mario', nome_normalizzato: 'mario', data_check: '2026-12-19', ora_check: '12:30' },
];
const vociManuali = clientiCalendario(clientiRicerca, schede, [...senzaScheda, ...manuali]);
const voceManuale = vociManuali.find((v) => v.manuale);
assert.equal(voceManuale.cliente.nome, 'Luca Bianchi');
assert.equal(voceManuale.scheda, null);
assert.deepEqual(
  suggerimentiClientiCalendario(vociManuali, 'luca bia').map((v) => v.cliente.nome),
  ['Luca Bianchi'],
);
assert.deepEqual(
  appuntamentiCalendario(clientiRicerca, schede, [...senzaScheda, ...manuali])
    .filter((a) => a.data === '2026-12-19').map((a) => [a.ora, a.cliente.nome]),
  [['09:00', 'Anna'], ['10:30', 'Marco Bianchi'], ['11:00', 'Mario'], ['12:00', 'Luca Bianchi']],
  'nome non registrato in elenco, nome senza cognome escluso',
);

// Associazione manuale nome inserito -> cliente elenco: icona
// omino con + all'estrema destra della barra nome, solo sulle
// righe manuali; al click si apre solo la barra di ricerca del
// cliente da associare (suggerimenti mentre scrive, nessuna
// lista completa, mai righe manuali), conferma sul posto se il
// cliente ha già un check diverso, sync scheda se presente
// altrimenti solo calendario sotto quel cliente, riga manuale
// rimossa.
assert.ok(calendario.includes('aria-label={`Associa cliente ${nomeCliente(a.cliente)}`}'), 'icona associa nella barra nome manuale');
assert.ok(calendario.includes('<path d="M18 3v6M15 6h6" />'), 'più in alto a destra dell’omino');
assert.ok(!calendario.includes('>Associa cliente</button>'), 'nessun tasto Associa cliente separato sotto la riga');
assert.ok(calendario.includes('menuClienteId === a.cliente.id && a.manuale &&'), 'associazione solo per nomi inseriti a mano');
assert.ok(calendario.includes('ariaLabel="Cerca cliente da associare"'));
assert.ok(calendario.includes('placeholder="Cerca cliente da associare…"'), 'Punto 12: puntini di sospensione uguali ovunque');
assert.ok(calendario.includes('vociClienti.filter((voce) => !voce.manuale)'), 'ricerca associazione solo clienti registrati');
assert.ok(calendario.includes('const suggerimentiAssocia = useMemo'), 'click omino: solo ricerca nome con suggerimenti');
assert.ok(calendario.includes('suggerimentiClientiCalendario(registrati, associa.testo)'), 'suggerimenti associazione mentre scrive');
assert.ok(!calendario.includes('listaAssocia'), 'niente lista completa associazione');
assert.ok(!calendario.includes('associaAttivi') && !calendario.includes('associaDisattivati'), 'niente gruppi attivi/disattivati in associazione');
assert.ok(!calendario.includes('aria-label="Elenco clienti da associare"'), 'niente elenco clienti da associare');
assert.ok(calendario.includes('onClick={() => scegliAssociazione(a, voce)}'), 'tocco suggerimento: associa');
assert.ok(calendario.includes('ha già un check il'), 'conferma sul posto se check già presente');
assert.ok(calendario.includes('Sostituirlo con questo appuntamento?'));
assert.ok(calendario.includes('onAssociaCheck(appuntamento, voce)'));
assert.ok(coach.includes('onAssociaCheck={associaCheckCalendario}'));
assert.ok(coach.includes('const associaCheckCalendario = async (appuntamento, voce) => {'));
assert.ok(coach.includes('Appuntamento associato al cliente e sincronizzato con la scheda.'));
assert.ok(coach.includes('Appuntamento associato al cliente (senza programmazione, solo calendario).'));
const associaCalendario = coach.slice(coach.indexOf('const associaCheckCalendario'), coach.indexOf('if (caricamento)'));
assert.ok(associaCalendario.includes('salvaAppuntamentoCalendarioCoach({ supabase, voce, prossimoCheck })'), 'associazione usa salvataggio unico');
assert.ok(percorso.includes('nome_calendario: null'), 'senza scheda: riga passa sotto il cliente');
assert.ok(!associaCalendario.includes("from('messaggi')"), 'associazione: nessun messaggio automatico');
assert.ok(!associaCalendario.includes("from('profiles')"), 'associazione: nessun profilo creato/modificato');

// Promemoria già inviato: da log e da chiave messaggio chat.
assert.ok(promemoriaGiaInviato([{ cliente_id: 'c1', data_check: '2026-12-19' }], 'c1', '2026-12-19'));
assert.ok(promemoriaGiaInviato(['promemoria-check:c1:2026-12-19'], 'c1', '2026-12-19'));
assert.ok(!promemoriaGiaInviato([{ cliente_id: 'c1', data_check: '2026-12-19' }], 'c1', '2026-12-20'));
assert.ok(!promemoriaGiaInviato([], 'c1', '2026-12-19'));

// Appuntamento passato: solo il carattere del nome cliente
// diventa grigio #555 (sfondo #F2F2F2 ruolo), futuro nome
// nero; vale per righe registrate e manuali, orario invariato.
assert.ok(calendario.includes("const passato = new Date(`${a.data}T${oraEffettiva || '23:59'}:00`) < adesso;"), 'passato da data+ora appuntamento');
assert.ok(calendario.includes("const coloreNome = passato ? '#555' : '#000';"), 'nome passato grigio, futuro nero');
assert.equal((calendario.match(/color: coloreNome/g) || []).length, 2, 'colore nome su riga manuale e registrata');
assert.ok(calendario.includes('setInterval(() => setAdesso(new Date()), 30000)'), 'aggiornamento orario per passaggio a grigio');
assert.ok(calendario.includes("background: menuClienteId === a.cliente.id ? '#fff' : '#F2F2F2'"), 'sfondo barra nome grigio ruolo, aperto bianco audit B3/B7');


// Riquadri omogenei, grandezza attuale: celle giorno identiche
// (vuote incluse, grigio chiarissimo), riga aggiunta e righe
// appuntamento su colonne fisse (orario/nome/azioni), così la
// lunghezza del nome non cambia larghezza o altezza dei riquadri;
// voci elenco/suggerimenti stessa altezza con testo su una riga.
assert.ok(calendario.includes("gridTemplateColumns: 'repeat(7, minmax(0, 1fr))'"), 'colonne giorni uguali');
assert.equal((calendario.match(/stileCellaVuota/g) || []).length, 2, 'celle vuote omogenee solo calendario base');
assert.ok(calendario.includes("background: '#F2F2F2', border: '1px solid #D8D8D8'"), 'cella vuota grigi ruolo audit B3');
assert.ok(calendario.includes('height: 40, minHeight: 40, maxHeight: 40'), 'celle giorno stessa altezza');
assert.ok(calendario.includes("gridTemplateColumns: '36px minmax(0, 1fr) 58px 36px'"), 'riga aggiunta colonne fisse');
assert.ok(calendario.includes("gridTemplateColumns: '58px minmax(0, 1fr) 36px 36px'"), 'riga appuntamento orario/nome/azioni fissi');
assert.ok(calendario.includes('height: 36, minHeight: 36, maxHeight: 36'), 'riquadri appuntamento stessa altezza');
assert.ok(calendario.includes('width: 58, minWidth: 58, maxWidth: 58'), 'orari stessa larghezza');
assert.ok(!calendario.includes("flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', textAlign: 'left', background: '#F2F2F2'"), 'nome non più dimensionato dal contenuto');
assert.ok(calendario.includes('height: 48, minHeight: 48, maxHeight: 48'), 'voci elenco stessa altezza');

// Sync editor -> calendario (regola Vincenzo): cambiando
// data/orario del check in editor la vecchia riga solo-calendario
// viene eliminata e resta solo la nuova data della scheda; trigger
// server copre anche sync offline, scheda nuova senza check non
// perde la riga da assorbire.
assert.ok(editor.includes("from('appuntamenti_calendario_coach')"), 'editor elimina vecchia riga calendario');
assert.ok(editor.includes('dataIsoValida(check.data) || checkJson !== checkBaseRef.current'), 'sync su data valida o check cambiato/cancellato');
assert.ok(editor.includes('ordinaSchedePerDataProgrammazione(candidati'), 'sync solo scheda più recente');
assert.ok(migrazioneSync.includes('create trigger sincronizza_calendario_da_scheda'));
assert.ok(migrazioneSync.includes('after insert or update of dati, cliente_id or delete on public.schede'));
assert.ok(migrazioneSync.includes("check_cambiato := (old.dati -> 'prossimoCheck') is distinct from (new.dati -> 'prossimoCheck')"));
assert.ok(migrazioneSync.includes('delete from public.appuntamenti_calendario_coach'));
assert.ok(schema.includes('create trigger sincronizza_calendario_da_scheda'), 'schema allineato al trigger');


// Ombra storico vecchio appuntamento sostituito: tabella separata,
// mai conteggi/pallini/promemoria/notifiche/prossimo check.
const clientiOmbra = [
  { id: 'c1', nome: 'Mario Rossi', ruolo: 'cliente', stato: 'approved' },
  { id: 'c2', nome: 'Luca Bianchi', ruolo: 'cliente', stato: 'trashed' },
];
const attiviOmbra = [{ cliente: clientiOmbra[0], data: '2027-01-15', ora: '11:00' }];
const storicoOmbra = [
  { id: 'o1', cliente_id: 'c1', nome_calendario: 'Mario Rossi', data_check: '2027-01-08', ora_check: '10:30' },
  { id: 'o2', cliente_id: 'c1', nome_calendario: 'Mario Rossi', data_check: '2027-01-08', ora_check: '10:30' },
  { id: 'o3', cliente_id: 'c1', nome_calendario: 'Mario Rossi', data_check: '2027-01-15', ora_check: '11:00' },
  { id: 'o4', cliente_id: 'c2', nome_calendario: 'Luca Bianchi', data_check: '2027-01-09', ora_check: '09:00' },
  { id: 'o5', cliente_id: null, nome_calendario: 'Anna Verdi', data_check: '2027-01-10', ora_check: '12:00' },
  { id: 'o6', cliente_id: 'c1', nome_calendario: 'Mario Rossi', data_check: '2027-02-31', ora_check: '10:30' },
];
const ombre = ombreCalendario(clientiOmbra, attiviOmbra, storicoOmbra, [], new Date(2027, 0, 14, 12, 0, 0));
assert.deepEqual(ombre.map((o) => o.id), ['o1', 'o5'], 'ombra vecchia data + manuale, niente doppioni/attivo/cestinato/data invalida');
assert.ok(ombre.every((o) => o.storico === true), 'ombre marcate storico');
assert.ok(calendario.includes('ombrePerGiorno'), 'ombre separate da perGiorno attivi');
assert.ok(!calendario.includes('perGiorno.set(o.data'), 'ombre mai nei conteggi/pallini');
assert.ok(calendario.includes('>storico</span>'), 'etichetta storico sulla riga ombra');
assert.ok(!calendario.includes('opacity: 0.45') && calendario.includes("background: '#F2F2F2', border: '1px dashed #D8D8D8', padding: '0 10px', color: '#555'"), 'ombra una sola attenuazione audit B9');
assert.ok(!calendario.includes('>ombra</span>'), 'niente scritta ombra nella cella giorno');
assert.ok(calendario.includes('const palliniPienezza = (numero) => (numero <= 0 ? 0 : numero <= 2 ? 1 : numero <= 4 ? 2 : numero <= 6 ? 3 : numero <= 8 ? 4 : 5)'), 'scala pienezza unica 1-2/3-4/5-6/7-8/9+');
assert.ok(calendario.includes('palliniPienezza((perGiorno.get(iso) || []).length)'), 'pallini attivi con scala unica');
assert.ok(calendario.includes('palliniPienezza((ombrePerGiorno.get(iso) || []).length)'), 'pallini storico con stessa scala');
assert.ok(calendario.includes("background: iso === giornoSel && spostamento?.dataPronta !== iso ? '#D8D8D8' : '#888'"), 'pallini storico grigi di sistema, leggibili su selezionato e su giorno pronto');
// X elimina solo ombra: conferma sul posto, persistente via coach.
assert.ok(calendario.includes('aria-label={`Elimina ombra storico ${nomeCliente(o.cliente)}`}'), 'X su ombra');
assert.ok(calendario.includes('onElimina={() => eliminaOmbra(o)}'), 'conferma riga ombra Elimina/Annulla');
assert.ok(calendario.includes('onEliminaOmbra(ombra)'), 'elimina ombra delegata al pannello');
assert.ok(coach.includes("from('storico_appuntamenti_calendario_coach')") && coach.includes('.delete()'), 'cancellazione persistente riga storico');
assert.ok(coach.includes('setStoricoAppuntamenti((attuali) => attuali.filter((r) => r.id !== ombra.id))'), 'ombra sparisce subito e non ricompare');
const eliminaOmbraCoach = coach.slice(coach.indexOf('const eliminaOmbraCalendario'), coach.indexOf('const salvaCheckCalendario'));
assert.ok(!eliminaOmbraCoach.includes("from('schede')") && !eliminaOmbraCoach.includes("from('appuntamenti_calendario_coach')"), 'elimina ombra non tocca attivo/prossimo check');
// Migrazione storico: tabella separata, RLS coach, GRANT espliciti,
// trigger sostituzione data, cancellazione senza ombra.
assert.ok(migrazioneStorico.includes('create table if not exists public.storico_appuntamenti_calendario_coach'));
assert.ok(migrazioneStorico.includes('enable row level security'));
assert.ok(migrazioneStorico.includes('grant select, delete on public.storico_appuntamenti_calendario_coach'));
assert.ok(migrazioneStorico.includes('to authenticated'));
assert.ok(migrazioneStorico.includes('grant select, insert, update, delete'));
assert.ok(migrazioneStorico.includes('create trigger ombra_storico_da_scheda'));
assert.ok(migrazioneStorico.includes('create trigger ombra_storico_da_calendario'));
assert.ok(migrazioneStorico.includes('vecchia_data <> nuova_data'), 'ombra solo cambio data scheda');
assert.ok(migrazioneStorico.includes('old.data_check is distinct from new.data_check'), 'ombra solo cambio data calendario');
assert.ok(migrazioneStorico.includes('on conflict do nothing'), 'ombre doppie idempotenti');
// Regola unica temporale in funzione condivisa dai due trigger,
// schema e migrazioni allineati (anche fix nome: rieseguirlo non
// deve far tornare la vecchia regola).
const cancelloOmbraPassata = "if (p_data + p_ora::time) at time zone 'Europe/Rome' >= now() then";
for (const [nomeSql, sql] of [['schema', schema], ['migrazione storico', migrazioneStorico], ['fix nome', migrazioneFixNome], ['migrazione ombra passata', migrazioneOmbraPassata]]) {
  assert.ok(sql.includes(cancelloOmbraPassata), `ombra solo passata in ${nomeSql}`);
  assert.ok(sql.includes('v_nome text') && sql.includes('trim(p.nome)') && !sql.includes('trim(nome)'), `nome qualificato in ${nomeSql}`);
}
assert.equal((migrazioneOmbraPassata.match(/create or replace function public\.registra_ombra_appuntamento/g) || []).length, 1, 'una sola funzione ombra, niente doppioni');
assert.ok(migrazioneOmbraPassata.includes('delete from public.storico_appuntamenti_calendario_coach'), 'pulizia ombre premature future');
assert.ok(migrazioneOmbraPassata.includes('delete from public.ombre_appuntamenti_cancellate_coach'), 'pulizia tombstone future premature');
assert.ok(migrazioneOmbraPassata.includes("coalesce(ora_check, '23:59')"), 'tombstone senza orario solo a giornata finita');
assert.ok(schema.includes('create table if not exists public.storico_appuntamenti_calendario_coach'), 'schema allineato storico');
assert.ok(schema.includes('create trigger ombra_storico_da_scheda'), 'schema allineato trigger ombra scheda');
assert.ok(schema.includes('grant select, delete on public.storico_appuntamenti_calendario_coach'), 'schema GRANT elimina ombra');

assert.ok(!/public\.appuntamenti(?!_)/.test(migrazioneStorico), 'nessuna tabella public.appuntamenti inesistente nella migrazione ombra');
assert.ok(!/public\.appuntamenti(?!_)/.test(schema), 'nessuna tabella public.appuntamenti inesistente nello schema');
for (const seed of ["('Giovanni Principe', date '2026-12-22', '15:00')", "('Andrea Tizzano', date '2026-12-22', '16:00')", "('Walter Rossi', date '2026-12-22', '17:00')"]) {
  assert.ok(migrazioneStorico.includes(seed), `seed storico solo nella migrazione storica ${seed}`);
  assert.ok(!schema.includes(seed), `schema senza seed/nomi reali ${seed}`);
}
assert.ok(migrazioneStorico.includes('case when count(p.id) = 1'), 'seed cliente_id solo match nome univoco, altrimenti null');
assert.ok(migrazioneStorico.includes('and not exists ('), 'seed ombre oggi idempotente senza doppioni');
assert.ok(migrazioneStorico.includes("(a.data_check + a.ora_check::time) at time zone 'Europe/Rome' < now()"), 'seed ombre solo se già passate');
// Schema da database vuoto: nessun seed, nessuna riga dati inserita.
assert.ok(!schema.includes('Seed storico'), 'schema senza seed storico');
assert.ok(!/insert into public\.storico_appuntamenti_calendario_coach\s*\n?\s*\(cliente_id, nome_calendario/.test(schema.split('create or replace function public.registra_ombra_appuntamento')[0]), 'schema: nessun insert seed ombre fuori dalla funzione');

// Passati data+orario senza nuovo appuntamento: ombra storico,
// fuori dagli attivi/conteggi, prossimo check intatto. Confine:
// istante esatto ancora attivo, un secondo dopo ombra.
const adessoOmbra = new Date(2026, 11, 22, 18, 0, 0);
assert.equal(appuntamentoPassato({ data: '2026-12-22', ora: '18:00' }, adessoOmbra), false, 'confine esatto ancora attivo');
assert.equal(appuntamentoPassato({ data: '2026-12-22', ora: '18:00' }, new Date(2026, 11, 22, 18, 0, 1)), true, 'un secondo dopo ombra');
assert.equal(appuntamentoPassato({ data: '2026-12-22', ora: '17:00' }, adessoOmbra), true, 'oggi orario passato ombra');
assert.equal(appuntamentoPassato({ data: '2026-12-22', ora: '19:00' }, adessoOmbra), false, 'oggi orario futuro attivo');
assert.equal(appuntamentoPassato({ data: '2026-12-21', ora: '23:30' }, adessoOmbra), true, 'ieri ombra');
assert.equal(appuntamentoPassato({ data: '2026-12-23', ora: '07:00' }, adessoOmbra), false, 'domani attivo');
const attiviPassati = [
  { cliente: { id: 'g1', nome: 'Giovanni Principe' }, data: '2026-12-22', ora: '15:00' },
  { cliente: { id: 'a1', nome: 'Andrea Tizzano' }, data: '2026-12-22', ora: '16:00' },
  { cliente: { id: 'w1', nome: 'Walter Rossi' }, data: '2026-12-22', ora: '17:00' },
  { cliente: { id: 'f1', nome: 'Futuro Cliente' }, data: '2026-12-22', ora: '19:00' },
];
assert.deepEqual(appuntamentiAttiviCalendario(attiviPassati, adessoOmbra).map((a) => a.cliente.id), ['f1'], 'passati fuori attivi/conteggi');
const clientiOggi = attiviPassati.map((a) => ({ ...a.cliente, ruolo: 'cliente', stato: 'approved' }));
assert.deepEqual(
  ombreCalendario(clientiOggi, attiviPassati, [], [], adessoOmbra).map((o) => `${o.cliente.nome} ${o.ora}`),
  ['Giovanni Principe 15:00', 'Andrea Tizzano 16:00', 'Walter Rossi 17:00'],
  'seed oggi come ombre derivate anche senza riga storico',
);
assert.deepEqual(
  ombreCalendario(clientiOggi, attiviPassati, [], [{ cliente_id: 'g1', nome_calendario: 'Giovanni Principe', data_check: '2026-12-22', ora_check: '15:00' }], adessoOmbra).map((o) => o.cliente.id),
  ['a1', 'w1'],
  'X tombstone: ombra cancellata non ricompare',
);
assert.ok(calendario.includes('appuntamentiAttiviCalendario(appuntamentiTutti, adesso)'), 'perGiorno solo attivi futuri');

// Simulazione spostamento (adesso 22/12 18:00): futuro spostato =
// nessuna ombra sulla vecchia data; passato spostato = ombra
// storico; istante esatto ancora attivo, nessuna ombra.
{
  const clientiSpostamento = [{ id: 's1', nome: 'Mario Rossi', ruolo: 'cliente', stato: 'approved' }];
  const attivoNuovo = [{ cliente: clientiSpostamento[0], data: '2026-12-29', ora: '09:00' }];
  const rigaStorico = (id, data, ora) => ({ id, cliente_id: 's1', nome_calendario: 'Mario Rossi', data_check: data, ora_check: ora });
  assert.deepEqual(
    ombreCalendario(clientiSpostamento, attivoNuovo, [rigaStorico('futura', '2026-12-23', '09:00')], [], adessoOmbra),
    [],
    'futuro spostato: nessuna ombra vecchia data',
  );
  assert.deepEqual(
    ombreCalendario(clientiSpostamento, attivoNuovo, [rigaStorico('esatta', '2026-12-22', '18:00')], [], adessoOmbra),
    [],
    'istante esatto: ancora attivo, nessuna ombra',
  );
  assert.deepEqual(
    ombreCalendario(clientiSpostamento, attivoNuovo, [rigaStorico('passata', '2026-12-22', '17:00')], [], adessoOmbra).map((o) => o.id),
    ['passata'],
    'passato spostato: ombra storico sulla vecchia data',
  );
  assert.deepEqual(
    ombreCalendario(
      clientiSpostamento,
      attivoNuovo,
      [rigaStorico('passata', '2026-12-22', '17:00'), rigaStorico('doppione', '2026-12-22', '17:00')],
      [{ cliente_id: 's1', nome_calendario: 'Mario Rossi', data_check: '2026-12-22', ora_check: '17:00' }],
      adessoOmbra,
    ),
    [],
    'X su ombra passata: eliminata, doppione non ricompare',
  );
  const segmentoOmbra = calendario.slice(calendario.indexOf('{ombreDelGiorno.map'), calendario.indexOf('{errore &&'));
  assert.ok(segmentoOmbra.includes('<TastoX') && segmentoOmbra.includes('attenuata') && segmentoOmbra.includes('<ConfermaEliminaRiga'), 'X ombra unica attenuata con Elimina/Annulla sulla riga');
}
assert.ok(coach.includes("from('ombre_appuntamenti_cancellate_coach')"), 'tombstone ombre persistente');
assert.ok(migrazioneStorico.includes('create table if not exists public.ombre_appuntamenti_cancellate_coach'), 'migrazione tombstone ombre');
assert.ok(migrazioneStorico.includes('grant select, insert, delete on public.ombre_appuntamenti_cancellate_coach'), 'GRANT tombstone authenticated');

// Simulazione percorso completo senza pop-up e salvataggio unico:
// primo tocco lista, secondo stesso giorno salva; scheda più
// recente fresca, manuale con riga stale, senza scheda, RLS con
// refresh sessione e rifiuto database specifico.
{
  assert.equal(normalizzaOraCalendario('9:00'), '09:00', 'orario storico senza zero');
  assert.equal(normalizzaOraCalendario('09:00:00'), '09:00', 'orario storico con secondi');
  assert.equal(normalizzaOraCalendario('25:00'), '', 'orario invalido azzerato');
  let stato = avviaSpostamentoCalendario({ cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, data: '2027-01-23', ora: '09:00' });
  let tocco = toccoGiornoSpostamento(stato, '2027-01-29');
  assert.equal(tocco.azione, 'lista', 'primo tocco 29 gennaio solo lista');
  stato = tocco.spostamento;
  tocco = toccoGiornoSpostamento(stato, '2027-01-30');
  assert.equal(tocco.azione, 'lista', 'giorno diverso riparte');
  stato = cambiaMeseSpostamento(tocco.spostamento);
  assert.equal(stato.dataPronta, '', 'cambio mese azzera giorno pronto');
  stato = toccoGiornoSpostamento(stato, '2027-01-29').spostamento;
  assert.equal(toccoGiornoSpostamento(stato, '2027-01-29').azione, 'salva', 'secondo tocco stesso giorno salva');

  const creaSupabaseFinto = ({ schedeDb = [], calendarioDb = [], errori = [] } = {}) => {
    const db = {
      schede: structuredClone(schedeDb),
      appuntamenti_calendario_coach: structuredClone(calendarioDb),
    };
    let refresh = 0;
    const applicaFiltri = (righe, filtri) => righe.filter((riga) => filtri.every(([tipo, campo, valore]) => (
      tipo === 'eq' ? riga[campo] === valore : riga[campo] == null
    )));
    class Query {
      constructor(tabella, operazione, valori = null) {
        this.tabella = tabella; this.operazione = operazione; this.valori = valori; this.filtri = [];
      }
      select() { return this; }
      eq(campo, valore) { this.filtri.push(['eq', campo, valore]); return this; }
      is(campo, valore) { this.filtri.push(['is', campo, valore]); return this; }
      esegui() {
        const chiave = `${this.tabella}:${this.operazione}`;
        const indiceErrore = errori.findIndex((e) => e.chiave === chiave && e.volte > 0);
        if (indiceErrore >= 0) {
          errori[indiceErrore].volte -= 1;
          return { data: null, error: errori[indiceErrore].error };
        }
        const righe = db[this.tabella];
        if (this.operazione === 'select') {
          return { data: structuredClone(applicaFiltri(righe, this.filtri)), error: null };
        }
        if (this.operazione === 'delete') {
          const daTenere = righe.filter((riga) => !applicaFiltri([riga], this.filtri).length);
          db[this.tabella] = daTenere;
          return { data: null, error: null };
        }
        if (this.operazione === 'update') {
          const riga = applicaFiltri(righe, this.filtri)[0];
          if (!riga) return { data: null, error: null };
          Object.assign(riga, structuredClone(this.valori));
          return { data: structuredClone(riga), error: null };
        }
        if (this.operazione === 'insert') {
          const riga = { id: `riga-${righe.length + 1}`, nome_normalizzato: this.valori.nome_calendario ? normalizzaNomeCalendario(this.valori.nome_calendario) : null, ...structuredClone(this.valori) };
          righe.push(riga);
          return { data: structuredClone(riga), error: null };
        }
        if (this.operazione === 'upsert') {
          let riga = righe.find((r) => r.cliente_id === this.valori.cliente_id);
          if (!riga) { riga = { id: `riga-${righe.length + 1}` }; righe.push(riga); }
          Object.assign(riga, structuredClone(this.valori), { nome_normalizzato: null });
          return { data: structuredClone(riga), error: null };
        }
        return { data: null, error: { code: 'TEST', message: `operazione ${chiave}` } };
      }
      async maybeSingle() {
        const esito = this.esegui();
        if (Array.isArray(esito.data)) return { data: esito.data[0] || null, error: esito.error };
        return esito;
      }
      then(risolvi, rifiuta) { return Promise.resolve(this.esegui()).then(risolvi, rifiuta); }
    }
    return {
      db,
      get refresh() { return refresh; },
      auth: { refreshSession: async () => { refresh += 1; return { error: null }; } },
      from(tabella) {
        return {
          select: () => new Query(tabella, 'select'),
          update: (valori) => new Query(tabella, 'update', valori),
          insert: (valori) => new Query(tabella, 'insert', valori),
          upsert: (valori) => new Query(tabella, 'upsert', valori),
          delete: () => new Query(tabella, 'delete'),
        };
      },
    };
  };

  const target = { data: '2027-01-29', ora: '09:00' };
  const fakeScheda = creaSupabaseFinto({
    schedeDb: [
      { id: 'vecchia', cliente_id: 'v1', created_at: '2026-11-01', dati: { dataScheda: '2026-11-01', prossimoCheck: { data: '2027-01-23', ora: '09:00' } } },
      { id: 'ultima', cliente_id: 'v1', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2027-01-23', ora: '09:00' } } },
      { id: 'cestinata', cliente_id: 'v1', created_at: '2026-12-20', dati: { dataScheda: '2026-12-20', cestinata: true, prossimoCheck: { data: '2027-01-23', ora: '09:00' } } },
    ],
    calendarioDb: [{ id: 'solo', cliente_id: 'v1', nome_calendario: null, nome_normalizzato: null, data_check: '2027-01-23', ora_check: '09:00' }],
  });
  let esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeScheda,
    voce: { cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, scheda: { id: 'vecchia' }, appuntamentoSenzaScheda: { id: 'solo' } },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, true, 'spostamento Vincenzo 29 gennaio con scheda');
  assert.equal(fakeScheda.db.schede.find((s) => s.id === 'ultima').dati.prossimoCheck.data, '2027-01-29', 'scrive scheda più recente fresca');
  assert.equal(fakeScheda.db.schede.find((s) => s.id === 'vecchia').dati.prossimoCheck.data, '2027-01-23', 'scheda vecchia intatta');
  assert.equal(fakeScheda.db.appuntamenti_calendario_coach.length, 0, 'riga solo-calendario assorbita');

  const fakeManuale = creaSupabaseFinto({
    calendarioDb: [{ id: 'manuale', cliente_id: null, nome_calendario: 'Vincenzo Cecora', nome_normalizzato: 'vincenzo cecora', data_check: '2027-01-23', ora_check: '09:00' }],
  });
  esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeManuale,
    voce: { cliente: { id: 'calendario:stale', nome: 'Vincenzo Cecora' }, manuale: true, scheda: null, appuntamentoSenzaScheda: { id: 'stale' } },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, true, 'manuale con id stale ritrova riga per nome');
  assert.equal(fakeManuale.db.appuntamenti_calendario_coach[0].data_check, '2027-01-29');

  const fakeSenza = creaSupabaseFinto();
  esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeSenza,
    voce: { cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, scheda: null },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, true, 'registrato senza scheda solo calendario');
  assert.equal(fakeSenza.db.appuntamenti_calendario_coach[0].data_check, '2027-01-29');

  const fakeRls = creaSupabaseFinto({
    schedeDb: [{ id: 'ultima', cliente_id: 'v1', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2027-01-23', ora: '09:00' } } }],
    errori: [{ chiave: 'schede:update', volte: 1, error: { code: '42501', message: 'new row violates row-level security policy' } }],
  });
  esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeRls,
    voce: { cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, scheda: { id: 'ultima' } },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, true, 'RLS/session: refresh e riprova una volta');
  assert.equal(fakeRls.refresh, 1);

  const fakeTrigger = creaSupabaseFinto({
    schedeDb: [{ id: 'ultima', cliente_id: 'v1', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2027-01-23', ora: '09:00' } } }],
    errori: [{ chiave: 'schede:update', volte: 2, error: { code: 'P0001', message: 'trigger storico rifiuta' } }],
  });
  esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeTrigger,
    voce: { cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, scheda: { id: 'ultima' } },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, false);
  assert.equal(esito.messaggio, 'Appuntamento non salvato. Riprova.', 'Punto 16: italiano chiaro, codice/dettaglio solo nei log');
  assert.doesNotMatch(esito.messaggio, /Controlla la connessione/);

  const fakeVuoto = creaSupabaseFinto();
  esito = await salvaAppuntamentoCalendarioCoach({
    supabase: fakeVuoto,
    voce: { cliente: { id: 'v1', nome: 'Vincenzo Cecora' }, scheda: { id: 'sparita' } },
    prossimoCheck: target,
  });
  assert.equal(esito.ok, false);
  assert.equal(esito.codice, 'NESSUNA_RIGA');
  assert.match(esito.messaggio, /dati sono cambiati nel frattempo/, 'Punto 16: stato cambiato in italiano chiaro');
}

console.log('test-calendario-coach: ok');
