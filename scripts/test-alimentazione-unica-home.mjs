// Alimentazione unica in HOME fuori dalle programmazioni:
// Generatore/Calcolatrice/Consigli e Database una sola volta,
// target macro secondo
// programmazione/data, diario/giornate/alimenti copie canoniche
// uniche per cliente, doppioni rimossi dal MENÙ scheda.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  datiAlimentazioneUnica,
  programmazioneScadutaCliente,
} from '../lib/alimentazione-unica.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');
const componente = leggi('components/AlimentazioneUnica.js');
const consigli = leggi('components/ConsigliDatabase.js');
const databaseAlimenti = leggi('components/DatabaseAlimenti.js');
const generatore = leggi('components/GeneratoreUnico.js');
const alimentazioneUi = leggi('components/alimentazione-ui.js');
const css = leggi('app/globals.css');
const info = leggi('app/info/page.js');
const didascaliaHome = leggi('components/DidascaliaHome.js');
const testoScorrevole = leggi('components/TestoScorrevole.js');
const login = leggi('app/login/page.js');

const schede = [
  {
    id: 'dicembre',
    created_at: '2026-12-01T10:00:00Z',
    dati: {
      clienteNome: 'Mario Rossi',
      dataScheda: '2026-12-01',
      prossimoCheck: { data: '2027-01-15', ora: '10:00' },
      kcal: [{ nome: 'ON', target: '', proteine: '180', carboidrati: '300', grassi: '60' }],
      diarioAlimentare: { '2026-12-21': { rigaNome: 'ON', pasti: [] } },
      diarioAlimentareMeta: { versione: 1, revisione: 200 },
      alimentiPersonalizzati: [{ nome: 'Skyr mio', c: 4, p: 11, g: 0 }],
      alimentiPersonalizzatiMeta: { versione: 1, revisione: 200 },
      giornateAlimentari: [],
      giornateAlimentariMeta: { versione: 1, revisione: 200 },
    },
  },
  {
    id: 'settembre',
    created_at: '2026-09-01T10:00:00Z',
    dati: {
      clienteNome: 'Mario Rossi',
      dataScheda: '2026-09-01',
      kcal: [{ nome: 'ON', target: '', proteine: '160', carboidrati: '250', grassi: '50' }],
      diarioAlimentare: { '2026-09-10': { rigaNome: 'ON', pasti: [] } },
      diarioAlimentareMeta: { versione: 1, revisione: 100 },
      alimentiPersonalizzati: [],
      alimentiPersonalizzatiMeta: { versione: 1, revisione: 100 },
      giornateAlimentari: [],
      giornateAlimentariMeta: { versione: 1, revisione: 100 },
    },
  },
];

// Target secondo programmazione/data: a dicembre valgono le righe
// di dicembre, a settembre quelle di settembre.
const dicembre = datiAlimentazioneUnica(schede, '2026-12-21');
assert.equal(dicembre.dati.kcal[0].proteine, '180', 'target dicembre dalla programmazione attiva');
assert.equal(dicembre.dati.dataScheda, '2026-12-01', 'data programmazione attiva dicembre');
const settembre = datiAlimentazioneUnica(schede, '2026-09-15');
assert.equal(settembre.dati.kcal[0].proteine, '160', 'target settembre dalla programmazione di settembre');

// Copie canoniche uniche: vince la revisione più alta ovunque.
assert.ok(dicembre.dati.diarioAlimentare['2026-12-21'], 'diario canonico presente');
assert.equal(dicembre.dati.alimentiPersonalizzati.length, 1, 'alimenti creati canonici');
assert.equal(dicembre.condivisi.diarioAlimentareMeta.revisione >= 200, true, 'meta diario canonica');

// Blocco rinnovo invariato: check + 10 giorni.
assert.equal(programmazioneScadutaCliente(schede, '2027-01-25'), false, 'entro 10 giorni dal check');
assert.equal(programmazioneScadutaCliente(schede, '2027-01-26'), true, 'oltre 10 giorni dal check');

// HOME: card Alimentazione tra Programmazioni e Andamento peso,
// stessi colori Programmazioni, vista unica Generatore/Calcolatrice.
assert.ok(home.includes('<CardAlimentazioneHome schede={schedeTutte} aperto={alimentazioneAperta}'), 'card Alimentazione in HOME controllata dallo stato unico tendine');
assert.ok(
  home.indexOf('Programmazioni') < home.indexOf('<CardAlimentazioneHome')
  && home.indexOf('<CardAlimentazioneHome') < home.indexOf("apriVista('peso')"),
  'card tra Programmazioni e Andamento peso',
);
assert.ok(home.includes("vista === 'generatore' || vista === 'consigli'"), 'vista unica Alimentazione');
assert.ok(home.includes("vistaUrl === 'calcolatrice' ? 'generatore'"), 'vecchio link Calcolatrice -> Generatore unico');
assert.ok(home.includes("['peso', 'generatore', 'consigli']"), 'vista Consigli e Database nell\'indirizzo');
assert.ok(componente.includes('Generatore, diario e database.'), 'didascalia Alimentazione esatta di Vincenzo');
assert.ok(!componente.includes('Generatore manuale/automatico, diario e database.'), 'vecchia didascalia Alimentazione eliminata');
assert.ok(home.includes('Tutte le programmazioni, in ordine cronologico.'), 'didascalia Programmazioni esatta di Vincenzo');
assert.ok(home.includes("import DidascaliaHome from '../../components/DidascaliaHome';"), 'didascalia Programmazioni: componente unico importato');
assert.ok(home.includes('<DidascaliaHome>'), 'didascalia Programmazioni componente unico');
assert.ok(!home.includes('didascalia-programmazioni') && !home.includes('Tutte le schede, in ordine di data'), 'vecchia didascalia Programmazioni eliminata');
assert.ok(componente.includes("import DidascaliaHome from './DidascaliaHome';"), 'sottotitolo Alimentazione: componente unico importato');
assert.ok(componente.includes('<DidascaliaHome>'), 'sottotitolo Alimentazione componente unico');
assert.ok(!componente.includes('didascalia-alimentazione'), 'vecchio sottotitolo Alimentazione eliminato');
assert.ok(didascaliaHome.includes('fontSize: 12') && didascaliaHome.includes("colore = '#fff'") && didascaliaHome.includes('color: colore') && didascaliaHome.includes('marginRight: 48') && didascaliaHome.includes("WebkitTextSizeAdjust: 'none'"), 'didascalie carattere piccolo 12 diretto, bianco di base, spazio icona');
assert.ok(home.includes('Storico, grafico ed andamento peso.'), 'didascalia Andamento peso esatta di Vincenzo');
assert.ok(home.includes('<DidascaliaHome>Messaggi, promemoria e avvisi.</DidascaliaHome>'), 'didascalia Chat esatta di Vincenzo');
assert.ok(!didascaliaHome.includes('TestoScorrevole') && didascaliaHome.includes("whiteSpace: 'nowrap'"), 'didascalie corte ferme, niente scorrimento');
assert.ok(!home.includes('Comprende: raccolta dati') && !componente.includes('Generatore manuale-automatico per lo sviluppo') && !home.includes('Invio del peso corporeo') && !home.includes('I nuovi messaggi saranno mostrati'), 'vecchie didascalie lunghe eliminate');
// Chat come Programmazioni/Alimentazione: Tendina figlia diretta
// della card, sempre montata (niente wrapper condizionale attorno),
// contenuto argento dentro la tendina, campo dentro la tendina
// (esiste solo a chat aperta), nuovi messaggi fuori e visibili a
// chat chiusa.
assert.ok(!home.includes('{(chatAperta || nuoviCoach.length > 0) && ('), 'vecchio wrapper condizionale Chat eliminato');
assert.ok(!home.includes('{chatAperta && <CampoInvioChat'), 'campo non piu montato/smontato di scatto fuori tendina');
assert.ok(home.includes('{!chatAperta && nuoviCoach.length > 0 && ('), 'nuovi messaggi visibili a Chat chiusa');
{
  const inizioChat = home.indexOf('riquadro-chat-home');
  const bloccoChat = home.slice(inizioChat, home.indexOf('contatti-propri', inizioChat));
  const iNuovi = bloccoChat.indexOf('{!chatAperta && nuoviCoach.length > 0 && (');
  const iTendina = bloccoChat.indexOf("<Tendina aperto={chatAperta} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('chat')}>");
  const iContenuto = bloccoChat.indexOf('<div className="contenuto-home-interno">', iTendina);
  const iCampo = bloccoChat.indexOf('<CampoInvioChat');
  const iFineTendina = bloccoChat.indexOf('</Tendina>');
  assert.ok(iNuovi > -1 && iNuovi < iTendina, 'nuovi messaggi fuori dalla tendina, prima di essa');
  assert.ok(iTendina > -1 && iContenuto > iTendina && iCampo > iContenuto && iCampo < iFineTendina, 'contenuto interno e campo dentro la tendina Chat');
  assert.equal((bloccoChat.match(/<Tendina aperto=\{chatAperta\} onChiusuraCompleta=/g) || []).length, 1, 'una sola Tendina Chat sempre montata');
}
assert.ok(home.includes('gap: 10, marginTop: 22') && home.includes('contatti-propri" style={{ marginTop: 18 }}'), 'gap HOME unico 10 invariato, sopra 22, contatti 18');
assert.equal((home.match(/<DidascaliaHome>/g) || []).length, 3, 'didascalie Programmazioni Andamento Chat bianche su bordeaux');
assert.ok(!home.includes("Storico dei pesi e grafico dell'andamento") && !home.includes('>Chat, promemoria e avvisi</div>') && !home.includes('Visualizza il messaggio in chat'), 'vecchie didascalie peso e chat eliminate');
assert.ok(testoScorrevole.includes("fontSize: 'inherit'") && testoScorrevole.includes("WebkitTextSizeAdjust: 'none'"), 'testo interno eredita 12 senza ingrandimento iOS');
assert.ok(!componente.includes('Generatore e Calcolatrice unici, fuori dalle programmazioni'), 'vecchia didascalia Alimentazione rimossa');
assert.ok(!componente.includes('Generatore per i macronutrienti attuali') && !componente.includes('consigli alimentare e'), 'vecchia didascalia Alimentazione rimossa');
assert.ok(componente.includes('className="griglia-target-alimentazione"'), 'TARGET a colonne in card');
assert.ok(!componente.includes('TARGET MACRO') && !componente.includes('titolo-target-alimentazione') && !css.includes('titolo-target-alimentazione'), 'vecchio titolo TARGET MACRO eliminato');
assert.ok(componente.includes("{unicoSenzaNome ? '' : 'TARGET'}") && componente.includes('>KCAL</span>') && componente.includes('>C</span>') && componente.includes('>P</span>') && componente.includes('>G</span>'), 'intestazioni colonne TARGET KCAL C P G');
assert.ok(componente.includes('const unicoSenzaNome = righe.length === 1 && !righe[0].nome;'), 'schema unico senza nome riconosciuto');
assert.ok(componente.includes("{unicoSenzaNome ? 'TARGET' : (r.nome || '•')}"), 'opzione A: pillola TARGET senza nome, ON/OFF altrimenti');
assert.ok(componente.includes('className="pillola-argento"'), 'ON/OFF in pillole argento');
assert.equal((componente.match(/intestazione-target-alimentazione/g) || []).length, 5, 'cinque intestazioni colonna dedicate');
assert.ok(!componente.includes('etichetta-macro-target-alimentazione') && !css.includes('etichetta-macro-target-alimentazione') && !componente.includes('nome-riga-target-alimentazione'), 'vecchie lettere K C P G ripetute eliminate');
assert.equal((componente.match(/valore-macro-target-alimentazione/g) || []).length, 4, 'grammature K C P G dedicate');
assert.ok(!componente.includes('date-target-alimentazione') && !css.includes('date-target-alimentazione'), 'date sotto TARGET MACRO eliminate');
assert.ok(!componente.includes('dataProgrammazione') && !componente.includes('dataCheck'), 'variabili date target eliminate');
assert.ok(css.includes('.target-alimentazione{background:var(--gradiente-bordeaux)!important'), 'riquadro target macro fondo centro bordeaux lati scuri');
assert.ok(css.includes('.griglia-target-alimentazione{position:relative!important;z-index:1!important;display:grid!important;grid-template-columns:minmax(72px,1.3fr) minmax(56px,1.1fr) repeat(3,minmax(40px,1fr))!important'), 'griglia TARGET cinque colonne allineate');
assert.ok(css.includes('.intestazione-target-alimentazione{background-image:var(--gradiente-testo)!important'), 'intestazioni TARGET sfumatura grigio bianco di sistema');
assert.ok(css.includes('.pillola-argento{display:inline-block!important;justify-self:center!important;min-width:44px!important') && css.includes('background-image:var(--gradiente-argento)!important;color:#4d0000!important'), 'pillole ON/OFF argento testo bordeaux');
assert.ok(home.includes('testo-sfumato-home testo-sfumato-home-centrato') && !home.includes('>VINCENZO CECORA</div>') && !home.includes('NATURAL BODYBUILDING &amp; FITNESS</div>') && home.includes('Ciao{nomeCliente') && home.includes('Prossimo check:'), 'intestazione HOME pulita: solo Ciao nome e Prossimo check sotto il logo');
assert.ok(home.includes('testo-sfumato-home-sinistra-destra') && home.includes('Programmazioni</span>'), 'titolo Programmazioni sinistra grigio destra bianco');
assert.ok(componente.includes('titolo-alimentazione testo-sfumato-home-sinistra-destra'), 'titolo Alimentazione sinistra grigio destra bianco');
assert.ok(css.includes('.home-trasparente .testo-sfumato-home,.pagina-login .testo-sfumato-login{') && css.includes('background-image: var(--gradiente-testo)!important;-webkit-background-clip:text!important'), 'sfumatura propria ristretta a ogni scritta HOME');
assert.ok(css.includes('.home-trasparente .testo-sfumato-home-sinistra-destra{') && css.includes('background-image:var(--gradiente-testo-titoli)!important;-webkit-background-clip:text!important'), 'titoli Programmazioni e Alimentazione sfumano prima nel bianco');
assert.ok(info.includes('tasto-info-fascio tasto-info-fascio-chi-sono') && info.includes('tasto-info-fascio tasto-info-fascio-panoramica'), 'fascio solo nei tasti INFO');
assert.ok(css.includes("points='43,0 57,0 79,100 21,100'") && css.includes("points='20,0 80,0 100,100 0,100'") && css.includes('feGaussianBlur stdDeviation=\'3.5\'') && !css.includes('tasto-info-fascio-chi-sono::before{clip-path') && css.includes('filter:blur(7px)!important'), 'fascio INFO stretto alto diagonale linea grigia meno dura');
assert.ok(css.includes('a.tasto-info-fascio{position:relative!important;overflow:hidden!important;isolation:isolate!important;background:linear-gradient(90deg,#888 0%,#bebebe 50%,#888 100%)!important'), 'fuori fascio tasti INFO meno illuminati');
assert.ok(css.includes('a.tasto-info-fascio>span{position:relative!important;z-index:1!important;color:#4d0000!important;-webkit-text-fill-color:#4d0000!important}'), 'testi Chi sono e Panoramica APP bordeaux leggibili sopra il fascio');
assert.equal((info.match(/testo-sfumato-info/g) || []).length, 5, 'scritte INFO sfumate: intestazione e INFO');
assert.equal((login.match(/testo-sfumato-login testo-sfumato-login-centrato/g) || []).length, 6, 'login: nome, Natural, APP COACHING, Dott e testi sotto tasti sfumati HOME');
assert.ok(css.includes('.home-trasparente .testo-sfumato-home,.pagina-login .testo-sfumato-login{') && css.includes('background-image: var(--gradiente-testo)!important'), 'login riusa sfumatura scritture HOME');
assert.ok(login.includes('<h1>Accedi</h1>') && login.includes('<label htmlFor="email">Email</label>') && login.includes('<label htmlFor="password">Password</label>') && css.includes('.pagina-login .login-card label { color: #fff; -webkit-text-fill-color: #fff; }'), 'Accedi Email Password bianchi senza sfumatura');
assert.ok(css.includes('.pagina-login form button.btn{background-image:linear-gradient(90deg,#888 0%,#fff 30%,#fff 70%,#888 100%)!important;color:#4d0000!important;-webkit-text-fill-color:#4d0000!important;border:1px solid #fff!important}'), 'tasti Accedi Registrati grigio lati bianco centro testo bordeaux contorno bianco');
assert.ok(login.includes('className="btn tasto-info-login"') && css.includes('.pagina-login .login-card form button.btn, .pagina-login .login-card a.tasto-info-login { width: 50%; height: 44px;') && css.includes('.pagina-login .login-card a.tasto-info-login{background:var(--gradiente-bordeaux)!important;color:#fff!important;border:1px solid #fff!important}'), 'INFO login bordeaux radiale HOME stessa misura Accedi metà larghezza contorno bianco');
assert.ok(css.includes('.pagina-login .testo-sfumato-info{') && css.includes('background-image: var(--gradiente-testo)!important;-webkit-background-clip:text!important'), 'scritte INFO grigio lati bianco centro');
assert.ok(info.includes('<TastoIndietro variante="shell" href="/login" testo="‹ Torna ad Home/Accedi" />') && info.includes('<Contatti chiaro centro />') && !info.includes('testo-sfumato-info" style={{ margin'), 'INFO Torna ad Home/Accedi e contatti invariati');
assert.ok(!css.includes('didascalia-programmazioni') && !css.includes('didascalia-alimentazione'), 'vecchia regola CSS didascalie eliminata, governa DidascaliaHome');
assert.ok(!css.includes('lettera-bordo-bianco-esterno') && !componente.includes('lettera-bordo-bianco-esterno'), 'vecchia regola bordo bianco lettere eliminata, pillola argento unica');
assert.ok(!css.includes('pillola-target-alimentazione') && !componente.includes('pillola-target-alimentazione'), 'vecchia classe pillola TARGET sostituita dalla pillola argento unica');
assert.ok(!componente.includes('filigrana-loghi-target-alimentazione') && !componente.includes('logo-target-') && !css.includes('filigrana-loghi-target-alimentazione'), 'icone filigrana dietro TARGET eliminate');
assert.ok(!componente.includes('FiligranaLogo'), 'filigrana via da Generatore Consigli Database e avviso senza programmazione');
assert.ok(css.includes('align-items:center!important;text-align:center!important'), 'colonne TARGET centrate');
assert.ok(css.includes('.valore-macro-target-alimentazione{color:#fff!important;font-size:17px!important;font-weight:800!important') && css.includes('border-left:1px solid #888!important'), 'valori TARGET bianchi grassetto con divisori grigi');
assert.ok(componente.includes('<span className="testo-tasto-alimentazione">GENERATORE<br />MACRO</span>') && !componente.includes('CALCOLATRICE<br />MACRO/DIARIO') && componente.includes('<span className="testo-tasto-alimentazione">CONSIGLI E<br />DATABASE</span>'), 'due tasti Alimentazione, Calcolatrice eliminata');
assert.ok(!componente.includes('FiligranaTastoAlimentazione'), 'filigrane loghi tasti Alimentazione eliminate come prima');
assert.ok(!css.includes('filigrana-tasto-alimentazione'), 'regole filigrana tasti eliminate');
assert.ok(css.includes('.testo-tasto-alimentazione{color:#000!important}'), 'scritte tasti Alimentazione nere');
assert.ok(!componente.includes('logo-tasto-alimentazione') && !css.includes('logo-tasto-alimentazione'), 'nessun logo sopra i tre tasti Alimentazione');
assert.ok(css.includes('button.tasto-alimentazione{background-image:var(--gradiente-argento);color:#000!important'), 'testo tasti Alimentazione nero da regola unica');
assert.ok(componente.includes("onApri('consigli')"), 'tasto Consigli e Database apre la sezione unica');
assert.ok(css.includes('.home-trasparente .riquadro-home-bordeaux{--radius-tendina-chiusa:35px;--radius-tendina-aperta:18px;position:relative;background:var(--gradiente-bordeaux);border:2px solid transparent;overflow:visible}'), 'regola colore unica quattro card HOME bordeaux');
assert.ok(!css.includes('.riquadro-home:first-child{') && !css.includes('button.riquadro-home{background-image:var(--gradiente-argento)') && !css.includes('.riquadro-home:has(textarea){'), 'vecchie regole argento/separate HOME eliminate');
assert.equal((home.match(/riquadro-home-bordeaux/g) || []).length, 3, 'Programmazioni Andamento Chat nella regola unica');
assert.ok(componente.includes('riquadro-home riquadro-home-bordeaux riquadro-alimentazione'), 'Alimentazione nella regola unica');
assert.ok(css.includes('.home-trasparente .contenuto-home-interno{background-image:var(--gradiente-argento);margin:0 14px 14px;border-radius:8px;padding:10px}') && css.includes('.home-trasparente .riquadro-chat-home .contenuto-home-interno{margin:14px 2px 2px}'), 'cornice interna unica Programmazioni Alimentazione Chat margini 14 radius 8 padding 10');
assert.equal((home.match(/contenuto-home-interno/g) || []).length, 3, 'cornice interna Programmazioni, anteprima nuovi Chat e contenuto tendina Chat');
assert.ok(!css.includes('contenuto-chat-home') && !css.includes('contenuto-alimentazione') && !home.includes('contenuto-chat-home') && !componente.includes('contenuto-alimentazione'), 'vecchie regole argento a filo eliminate');
assert.ok(!home.includes('DidascaliaHome colore='), 'didascalie HOME tutte bianche su bordeaux');
assert.ok(css.includes('.home-trasparente::before{') && css.includes('background-image: var(--gradiente-bordeaux-verticale)!important'), 'sfondo pagina HOME solo basso scuro verso alto barra');
assert.ok(home.includes('className="home-trasparente"') && !home.includes("overflowY: 'auto', background: 'radial-gradient"), 'vecchio radiale sfondo pagina HOME eliminato');
assert.ok(css.includes('.home-trasparente .riquadro-home-bordeaux::before{') && css.includes('background-image: var(--gradiente-testo)!important') && css.includes('mask-composite:exclude!important'), 'anello unico quattro card grigio lati bianco centro');
assert.ok(!css.includes('.riquadro-home:first-child{border:2px solid #fff!important') && !css.includes('.riquadro-alimentazione{background:transparent!important;border:2px solid #fff!important'), 'vecchio bordo bianco Programmazioni e Alimentazione eliminato');
assert.ok(!css.includes('button.testata-alimentazione{'), 'testata Alimentazione: regola morta rimossa, inline background none');
assert.ok(css.includes('card HOME senza regole inline morte' && !css.includes('.home-trasparente .riquadro-home button,.home-trasparente .riquadro-home textarea{')), 'Programmazioni stesso colore barra Alimentazione: testata trasparente su fondo bordeaux');
assert.ok(!css.includes('.home-trasparente .riquadro-home button,.home-trasparente .riquadro-home textarea{background:rgba(40,0,0,.58)'), 'velo scuro Programmazioni rimosso');
assert.ok(componente.includes('className="contenuto-home-interno"'), 'Alimentazione stessa cornice interna unica');
assert.ok(css.includes('button.tasto-alimentazione'), 'tasti argento bordeaux');
assert.ok(componente.includes("import Tendina from './Tendina';"), 'menu tendina Alimentazione');
assert.ok(componente.includes('export function CardAlimentazioneHome({ schede, aperto, onToggle, onChiusuraCompleta, onApri, gestioneCoach = false })'), 'Alimentazione controllata: chiusa in partenza dallo stato unico HOME');
assert.ok(componente.includes("{aperto ? '▾' : '▸'} Alimentazione"), 'freccia tendina Alimentazione');
assert.ok(componente.includes('<Tendina aperto={aperto} onChiusuraCompleta={onChiusuraCompleta}>'), 'contenuto Alimentazione in tendina con callback chiusura');
assert.ok(componente.includes('className="logo-alimentazione-rilievo"') && componente.includes("float: 'right'") && componente.includes("filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))'"), 'logo Alimentazione in rilievo a destra');

// Componente unico: stessi handler condivisi per entrambe le
// sezioni, propagazione solo parti condivise a tutte le schede.
assert.ok(componente.includes('<GeneratoreUnico dati={dati} schedeCliente={schedeRef.current}'), 'Generatore unico con schede per target data');
assert.equal((alimentazioneUi.match(/fontWeight: 800,\n    fontSize: 14,\n    lineHeight: 1.15,\n    textTransform: 'uppercase',/g) || []).length, 1, 'A12 nomi pasti stampatello grassetto: IntestazionePasto unica');
assert.equal((generatore.match(/<IntestazionePasto/g) || []).length, 1, 'intestazione pasto unica, sezione unica');
assert.ok(!componente.includes('CalcolatriceMacro') && !componente.includes('GeneratoreAlimentare'), 'vecchi componenti separati eliminati');
assert.ok(componente.includes('<ConsigliDatabase dati={dati} chiaveCondivisa={userId} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} />'), 'Consigli e Database unico con alimenti condivisi');
assert.equal(componente.includes('<NomeDataProgrammazione'), false, 'Consigli senza nome/data sotto la barra');
assert.ok(generatore.includes('<NomeDataProgrammazione dati={dati} />'), 'Generatore nome/data sotto spazio TOTALE');
assert.ok(consigli.includes('<DatabaseAlimenti dati={dati} chiaveCondivisa={chiaveCondivisa} onAlimentiPersonalizzati={onAlimentiPersonalizzati} />'), 'Database alimenti in Consigli e Database');
assert.ok(databaseAlimenti.includes('variante="argento"') && databaseAlimenti.includes('DATABASE ALIMENTI'), 'A17 tasto DATABASE ALIMENTI btn-azione argento h44 pillola');
assert.ok(consigli.includes('NOTE GENERALI E CONSIGLI') && consigli.includes('MIGLIORI ALIMENTI CONSIGLIATI PER IL RAGGIUNGIMENTO DEI MACRO E DELLE KCAL'), 'contenuto Consigli spostato intero');
assert.equal((componente.match(/onSalvaGiornata=\{salvaGiornataSalvata\}/g) || []).length, 1, 'giornate salvate nel Generatore unico');
assert.ok(componente.includes("accoda({"), 'coda offline propagazione');
assert.ok(componente.includes('revisioneDiario(attuale.dati)'), 'controllo revisione diario');
assert.ok(componente.includes('revisioneGiornateSalvate(attuale.dati)'), 'controllo revisione giornate');
assert.ok(componente.includes('revisioneAlimentiPersonalizzati(attuale.dati)'), 'controllo revisione alimenti');

// MENÙ scheda: doppioni Generatore/Calcolatrice/Consigli rimossi,
// vecchi link portano alla HOME Alimentazione.
assert.ok(!scheda.includes("sezione: 'generatore'") && !scheda.includes("sezione: 'calcolatrice'") && !scheda.includes("sezione: 'consigli'"), 'tasti doppioni rimossi dal MENÙ');
assert.ok(!scheda.includes('GeneratoreUnico') && !scheda.includes('ConsigliElenchi') && !scheda.includes('<DatabaseAlimenti'), 'componenti non più nella scheda');
assert.ok(scheda.includes("nome === 'consigli'") && scheda.includes("nome === 'calcolatrice' ? 'generatore' : nome"), 'vecchi link alla HOME Alimentazione');

console.log('test-alimentazione-unica-home: ok');
