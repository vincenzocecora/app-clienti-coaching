// Genera lib/alimenti-crea-mappati.js dal mapping approvato:
// solo le 189 voci stato=mappato. I campi CREA assenti (vuoti o
// "tr") NON vengono scritti: restano segnalati in valoriMancanti e
// l'app conserva il valore attuale/stima segnalata, mai uno zero
// inventato come dato CREA.
import { readFileSync, writeFileSync } from 'node:fs';

const csv = readFileSync(new URL('../data/crea/mapping-alimenti-attuali.csv', import.meta.url), 'utf8');
const righe = csv.trim().split(/\r?\n/);
const intestazioni = righe[0].split(';');
const records = righe.slice(1).map((riga) => {
  const valori = riga.split(';');
  return Object.fromEntries(intestazioni.map((h, i) => [h, valori[i] ?? '']));
});

const numero = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const CAMPI = [
  ['kcal_crea', 'kcal'], ['c_crea', 'c'], ['p_crea', 'p'], ['g_crea', 'g'],
  ['zuccheri_crea', 'zuccheri'], ['fibre_crea', 'fibre'],
  ['saturi_g_derivati', 'grassiSaturi'], ['sodio_mg_crea', 'sodioMg'],
  ['potassio_mg_crea', 'potassioMg'], ['amido_crea', 'amidoCrea'],
];
const NOMI_MANCANTI = {
  ...Object.fromEntries(CAMPI.map(([csvNome, campo]) => [csvNome, campo])),
  saturi_pct_crea: 'grassiSaturi',
};

const mappati = {};
for (const r of records.filter((x) => x.stato === 'mappato')) {
  const voce = {
    fonte: 'CREA',
    codiceCrea: r.codice_crea,
    nomeCrea: r.nome_crea,
    urlCrea: r.url_crea,
  };
  for (const [csvNome, campo] of CAMPI) {
    const n = numero(r[csvNome]);
    if (n !== null) voce[campo] = n;
  }
  voce.valoriMancanti = String(r.campi_mancanti || '')
    .split(/[,|\s]+/)
    .filter(Boolean)
    .map((k) => NOMI_MANCANTI[k] || k)
    .filter((k, i, a) => a.indexOf(k) === i);
  // Coerenza con quanto realmente applicato: un campo presente nei
  // valori non è mancante, uno assente lo è anche se la nota CSV lo
  // elencava con altra grafia.
  for (const [, campo] of CAMPI) {
    if (campo === 'amidoCrea') continue;
    const presente = voce[campo] !== undefined;
    const elencato = voce.valoriMancanti.includes(campo);
    if (presente && elencato) voce.valoriMancanti = voce.valoriMancanti.filter((k) => k !== campo);
    if (!presente && !elencato) voce.valoriMancanti.push(campo);
  }
  mappati[r.nome_attuale] = voce;
}

const conteggi = {};
for (const r of records) conteggi[r.stato] = (conteggi[r.stato] || 0) + 1;

const contenuto = `// GENERATO da scripts/genera-alimenti-crea.mjs — non modificare a mano.
// Fonte: CREA – Centro di ricerca Alimenti e Nutrizione, Tabelle di
// Composizione degli Alimenti, www.alimentinutrizione.it.
// ${Object.keys(mappati).length} alimenti generici mappati su scheda CREA
// ufficiale, valori per 100 g di parte edibile. C = carboidrati
// disponibili CREA. Saturi derivati da % lipidi CREA. I campi CREA
// assenti non sono presenti qui e sono elencati in valoriMancanti:
// l'app conserva per essi il valore attuale o la stima segnalata.
// Ambigui, assenti in CREA e commerciali/proteici NON sono in
// questa mappa. Mozzarella di bufala è mappata ma in app vince
// l'override Vincenzo (188 CREA effettive su 330 voci).

export const ALIMENTI_CREA_MAPPATI = ${JSON.stringify(mappati, null, 2)};
`;

writeFileSync(new URL('../lib/alimenti-crea-mappati.js', import.meta.url), contenuto);
console.log('Stati mapping:', conteggi);
console.log('Voci CREA generate:', Object.keys(mappati).length);
