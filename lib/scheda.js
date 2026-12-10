// Modello dati della scheda + calcoli + contenuti precompilati.
// Fonte: Specifica Fase 0 (9 dicembre 2026) e foglio per sviluppatori.
// La scheda è congelata in v1: non aggiungere sezioni.

export const BORDEAUX = '#4d0000';

export const SESSI = ['Uomo', 'Donna'];

export const PLICHE = ['petto', 'ascella', 'tricipite', 'sottoscapolare', 'addome', 'sovrailiaca', 'coscia'];
export const PLICHE_LABEL = {
  petto: 'Petto',
  ascella: 'Ascella',
  tricipite: 'Tricipite',
  sottoscapolare: 'Sottoscapolare',
  addome: 'Addome',
  sovrailiaca: 'Sovrailiaca',
  coscia: 'Coscia',
};

export const CIRCONFERENZE = [
  'spalle', 'torace', 'addome', 'fianchi',
  'braccioRilassato', 'braccioContratto', 'avambraccio', 'coscia', 'polpaccio',
];
export const CIRCONFERENZE_LABEL = {
  spalle: 'Spalle',
  torace: 'Torace',
  addome: 'Addome',
  fianchi: 'Fianchi',
  braccioRilassato: 'Braccio (rilassato)',
  braccioContratto: 'Braccio (contratto)',
  avambraccio: 'Avambraccio',
  coscia: 'Coscia',
  polpaccio: 'Polpaccio',
};

export const BIA_CAMPI = [
  'fm', 'lbm', 'acqua', 'grassoViscerale', 'densitaOssea', 'etaMetabolica', 'bmr',
];
export const BIA_LABEL = {
  fm: '%FM',
  lbm: 'LBM',
  acqua: '% acqua totale',
  grassoViscerale: 'Grasso viscerale',
  densitaOssea: 'Densità ossea',
  etaMetabolica: 'Età metabolica',
  bmr: 'BMR',
};

export const ATTREZZI_CARDIO = ['Tapis roulant', 'Ellittica', 'Climbmill', 'Step', 'Cyclette'];
export const TEMPI_CARDIO = ['', "5'", "10'", "15'", "20'", "25'", "30'"]; // '' = '-'
export const PEN_RES = ['', ...Array.from({ length: 15 }, (_, i) => String(i + 1))];
export const VELOCITA = ['', ...Array.from({ length: 25 }, (_, i) => String(i + 1))];

// 16 tecniche di intensità, Slow-Negative incluso (decisione 10 dicembre 2026).
export const TECNICHE = [
  'Rep-Range', 'Series-Add', 'RM', 'Baseline', 'Pause-Rep', 'Drop-Set',
  'Cluster-Set', 'Back-Off', 'Rest-Pause', 'Iso-Rest', 'Iso-Hold',
  'Time-Constrast', 'Slow-Negative', 'Super-Set', 'Tri-Set', 'Giant-Set',
];

// Spiegazioni brevi. ATTENZIONE: i testi completi sono quelli della scheda di
// Salvatore nel modello Muse; questi vanno verificati e sostituiti con quelli
// esatti prima del lancio (vedi README).
export const TECNICHE_SPIEGAZIONE = {
  'Rep-Range': 'Lavoro su un intervallo di ripetizioni prefissato, con progressione del carico quando si raggiunge il limite alto dell’intervallo.',
  'Series-Add': 'Aggiunta progressiva di serie nel corso delle settimane, a parità di carico e ripetizioni.',
  'RM': 'Serie portate al massimo numero di ripetizioni possibili con il carico dato (repetition maximum).',
  'Baseline': 'Serie di riferimento a carico e ripetizioni stabiliti, da cui misurare le progressioni successive.',
  'Pause-Rep': 'Pausa breve in una fase del movimento, per aumentare il tempo sotto tensione e il controllo.',
  'Drop-Set': 'Riduzione del carico a cedimento raggiunto, per proseguire la serie con ripetizioni aggiuntive.',
  'Cluster-Set': 'Serie divisa in mini-blocchi separati da pause brevissime, per mantenere qualità e carico alto.',
  'Back-Off': 'Dopo la serie pesante, una o più serie di scarico con carico ridotto.',
  'Rest-Pause': 'Pausa breve dopo il cedimento, poi altre ripetizioni con lo stesso carico.',
  'Iso-Rest': 'Tenuta isometrica al termine o durante la serie, prima di riprendere il movimento.',
  'Iso-Hold': 'Tenuta isometrica in posizione fissa per il tempo stabilito.',
  'Time-Constrast': 'Alternanza di fasi lente e fasi esplosive all’interno della stessa serie.',
  'Slow-Negative': 'Fase eccentrica eseguita lentamente e con controllo, per aumentare lo stimolo meccanico.',
  'Super-Set': 'Due esercizi eseguiti in successione senza recupero tra loro.',
  'Tri-Set': 'Tre esercizi eseguiti in successione senza recupero tra loro.',
  'Giant-Set': 'Quattro o più esercizi eseguiti in successione senza recupero tra loro.',
};

export const INTEGRATORI = [
  { nome: 'Multivitaminico', dose: '1 compressa al giorno' },
  { nome: 'Creatina', dose: '5g al giorno' },
  { nome: 'Aminoacidi essenziali', dose: '1g x 10kg di peso corporeo' },
  { nome: 'Aminoacidi ramificati', dose: '1g x 10kg di peso corporeo' },
  { nome: 'Proteine in polvere', dose: "all'occorrenza per raggiungere la quota proteica stabilita" },
  { nome: 'Omega-3', dose: '2 soft gel al giorno (1 insieme alla colazione, 1 insieme alla cena)' },
  { nome: 'Altro', dose: '' },
];

// ---- Calcoli ----

export function calcolaEta(dataNascita) {
  if (!dataNascita) return '';
  const n = new Date(dataNascita);
  if (Number.isNaN(n.getTime())) return '';
  const oggi = new Date();
  let eta = oggi.getFullYear() - n.getFullYear();
  const m = oggi.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && oggi.getDate() < n.getDate())) eta -= 1;
  return eta >= 0 ? eta : '';
}

// Jackson & Pollock 7 pliche + Siri. Restituisce null se incompleto.
export function jacksonPollock(pliche, sesso, eta, peso) {
  const valori = PLICHE.map((k) => parseFloat(pliche[k]));
  if (valori.some((v) => Number.isNaN(v)) || eta === '' || eta == null) return null;
  const somma = valori.reduce((a, b) => a + b, 0);
  const e = Number(eta);
  let densita;
  if (sesso === 'Donna') {
    densita = 1.097 - 0.00046971 * somma + 0.00000056 * somma * somma - 0.00012828 * e;
  } else {
    densita = 1.112 - 0.00043499 * somma + 0.00000055 * somma * somma - 0.00028826 * e;
  }
  const perc = 495 / densita - 450;
  const p = parseFloat(peso);
  const fm = !Number.isNaN(p) ? (p * perc) / 100 : null;
  const ffm = fm != null ? p - fm : null;
  return { somma, densita, perc, fm, ffm };
}

export function kcalDaMacro(p, c, g) {
  const pp = parseFloat(p) || 0;
  const cc = parseFloat(c) || 0;
  const gg = parseFloat(g) || 0;
  return pp * 4 + cc * 4 + gg * 9;
}

// ---- Scheda vuota / precompilata ----

export function nuovaSchedaVuota() {
  return {
    clienteNome: '',
    dataScheda: new Date().toISOString().slice(0, 10),
    sesso: 'Uomo',
    anagrafica: { dataNascita: '', altezza: '', peso: '' },
    pliche: { petto: '', ascella: '', tricipite: '', sottoscapolare: '', addome: '', sovrailiaca: '', coscia: '' },
    circonferenze: { spalle: '', torace: '', addome: '', fianchi: '', braccioRilassato: '', braccioContratto: '', avambraccio: '', coscia: '', polpaccio: '' },
    bia: { fm: '', lbm: '', acqua: '', grassoViscerale: '', densitaOssea: '', etaMetabolica: '', bmr: '' },
    kcal: [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }],
    integrazione: INTEGRATORI.map((i) => ({ nome: i.nome, selezionato: false, note: '' })),
    attivazione: attivazionePrecompilata(),
    defaticamento: defaticamentoPrecompilato(),
    programmi: [
      { nome: 'A', esercizi: [] },
      { nome: 'B', esercizi: [] },
      { nome: 'C', esercizi: [] },
    ],
    prossimoCheck: { data: '', ora: '' },
  };
}

function rigaEsercizio(nome, set, rep, rec, nota) {
  return { tipo: 'esercizio', nome, set, rep, rec, nota: nota || '', notaAperta: false };
}
function rigaCardio(attrezzo, tempo, penRes, velocita, nota) {
  return { tipo: 'cardio', attrezzo, tempo, penRes, velocita, nota: nota || '', notaAperta: false };
}

export function attivazionePrecompilata() {
  return [
    rigaCardio('Tapis roulant', "5'", '3', '5', ''),
    rigaEsercizio('Dislocazioni con asta / band elastica', '2', '10', '30"', ''),
    rigaEsercizio('Aperture posteriori band elastica in piedi', '2', '10', '30"', ''),
    rigaEsercizio('Squat', '2', '10', '30"', 'Carico corporeo.'),
    rigaEsercizio('Frog squat isometrico in buca', '2', '30"', '30"', ''),
    rigaEsercizio('Serie di avvicinamento', '10/12', '', '40"/1\'', 'Effettuare almeno 2-3 serie di ramping, di avvicinamento.'),
  ];
}

export function defaticamentoPrecompilato() {
  return [
    rigaEsercizio('Core training', '4', 'Cedimento', "1'", 'Scelta esercizio core a fine sessione.'),
    rigaCardio('Tapis roulant', "15'", '8', '4', 'Mantenere un BPM compreso tra 110-140.'),
    rigaEsercizio('Stretching', '', '', '', ''),
  ];
}

// Tecniche selezionate negli esercizi, una sola volta, in ordine di apparizione.
export function tecnicheSelezionate(dati) {
  const viste = new Set();
  const out = [];
  (dati.programmi || []).forEach((pr) => {
    (pr.esercizi || []).forEach((es) => {
      if (es.tecnica && !viste.has(es.tecnica)) {
        viste.add(es.tecnica);
        out.push(es.tecnica);
      }
    });
  });
  return out;
}

// Righe vuote non si salvano (regola Fase 0, punto 6).
export function pulisciScheda(dati) {
  const d = JSON.parse(JSON.stringify(dati));
  d.kcal = (d.kcal || []).filter((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi);
  if (!d.kcal.length) d.kcal = [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }];
  d.attivazione = (d.attivazione || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );
  d.defaticamento = (d.defaticamento || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );
  (d.programmi || []).forEach((pr) => {
    pr.esercizi = (pr.esercizi || []).filter((e) => e.nome || e.set || e.rep || e.rec || e.kg || e.tecnica);
  });
  return d;
}
