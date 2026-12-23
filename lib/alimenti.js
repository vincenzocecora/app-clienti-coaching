// Database alimenti condiviso Generatore unico/Database e
// helper comuni sugli alimenti.
import { arricchisciAlimento } from './nutrienti.js';
import { ALIMENTI_CREA_MAPPATI } from './alimenti-crea-mappati.js';
import { OVERRIDE_VINCENZO } from './alimenti-crea.js';

export { cercaAlimenti } from './ricerca-alimenti.js';

// Clic su grammatura o barra Cerca alimento: seleziona tutto il
// testo presente, così si scrive subito sopra quello già inserito.
// Unica copia, usata da Generatore unico.
export function selezionaGrammatura(e) {
  const campoGrammi = e.currentTarget;
  requestAnimationFrame(() => {
    try {
      campoGrammi.select();
      campoGrammi.setSelectionRange(0, campoGrammi.value.length);
    } catch { /* selezione non disponibile: il campo resta modificabile */ }
  });
}

// Valori per 100g: [kcal, carboidrati, proteine, grassi].
// Database condiviso Generatore unico, 330 voci (audit
// 2026-12-23): 188 CREA effettive, 48 ambigue corrette con valori
// rappresentativi approvati (nomi generici conservati, nessun
// doppione; Cous cous integrale senza "(crudo)"), 46 assenti in CREA,
// 44 commerciali/proteiche, 4 override Vincenzo (Petto di pollo,
// Sale, Carne bianca magra, Mozzarella di bufala). La mappa CREA
// ha 189 chiavi: Mozzarella di bufala è tra esse ma vince
// l'override. Campi CREA assenti segnalati in valoriMancanti e
// valore attuale/stima conservati, mai zero inventati.
export const ALIMENTI = [
  ['Avena', 389, 66, 17, 7], ['Latte intero', 64, 5, 3.3, 3.6], ['Latte scremato', 35, 5, 3.4, 0.2],
  ['Uova intere', 143, 1.1, 13, 10], ['Albume', 52, 0.7, 11, 0.2], ['Yogurt greco 0%', 59, 3.6, 10, 0.4],
  ['Yogurt greco intero', 97, 3.6, 9, 5], ['Pane integrale', 247, 41, 13, 3.4], ['Pane bianco', 265, 49, 9, 3.2],
  ['Fette biscottate', 408, 72, 11, 6], ['Marmellata', 250, 62, 0.4, 0.1], ['Miele', 304, 82, 0.3, 0],
  ['Banana', 89, 23, 1.1, 0.3], ['Mela', 52, 14, 0.3, 0.2], ['Proteine in polvere', 380, 8, 75, 6],
  ['Noci', 654, 14, 15, 65], ['Mandorle', 579, 22, 21, 50], ['Burro di arachidi', 588, 20, 25, 50],
  ['Pasta (cruda)', 371, 75, 13, 1.5], ['Riso (crudo)', 365, 80, 7, 0.7], ['Patate', 77, 17, 2, 0.1],
  ['Patate dolci', 86, 20, 1.6, 0.1], ['Cous cous (crudo)', 376, 77, 13, 0.6], ['Quinoa (cruda)', 368, 64, 14, 6],
  ['Petto di pollo', 106, 0, 24, 1.1], ['Tacchino', 135, 0, 29, 1], ['Manzo magro', 160, 0, 26, 6],
  ['Vitello', 107, 0, 20.7, 2.7], ['Maiale magro', 242, 0, 27, 14], ['Prosciutto cotto', 145, 1, 21, 6],
  ['Bresaola', 151, 0, 33, 2], ['Tonno al naturale', 116, 0, 26, 1], ['Salmone', 208, 0, 20, 13],
  ['Merluzzo', 82, 0, 18, 0.7], ['Orata', 96, 0, 20, 1.5], ['Gamberi', 99, 0.2, 24, 0.3],
  ['Mozzarella', 280, 3, 18, 22], ['Parmigiano', 431, 4, 38, 29], ['Ricotta', 174, 3, 11, 13],
  ['Fiocchi di latte', 98, 3.4, 11, 4.3], ['Olio EVO', 884, 0, 0, 100], ['Burro', 717, 0.1, 0.9, 81],
  ['Avocado', 160, 9, 2, 15], ['Verdure miste', 26, 2.6, 2.2, 0.3], ['Pomodoro', 18, 3.9, 0.9, 0.2],
  ['Insalata', 15, 2.9, 1.4, 0.2], ['Legumi cotti', 117, 17, 7.9, 0.7], ['Ceci cotti', 164, 27, 9, 2.6],
  ['Fagioli cotti', 127, 23, 9, 0.5], ['Lenticchie cotte', 116, 20, 9, 0.4], ['Cioccolato fondente', 546, 61, 5, 31],
  ['Gallette di riso', 387, 82, 7, 2.8], ['Wasa / cracker', 360, 65, 10, 7], ['Tortilla / piadina', 293, 49.8, 7.1, 6.9],
  ['Agnello', 294, 0, 25, 21], ['Ananas', 50, 13, 0.5, 0.1], ['Arancia', 47, 12, 0.9, 0.1],
  ['Asparagi', 20, 3.9, 2.2, 0.1], ['Barbabietola', 43, 10, 1.6, 0.2], ['Broccoli', 34, 6.6, 2.8, 0.4],
  ['Carote', 41, 10, 0.9, 0.2], ['Cavolfiore', 25, 5, 1.9, 0.3], ['Cetriolo', 15, 3.6, 0.7, 0.1],
  ['Cipolla', 40, 9, 1.1, 0.1], ['Cornetto', 406, 45, 8, 21], ['Cozze', 86, 3.7, 12, 2.2],
  ['Crema di riso (polvere)', 387, 86, 7.7, 1.2], ['Datteri', 282, 75, 2.5, 0.4], ['Farina di avena', 389, 66, 17, 7],
  ['Farro (crudo)', 335, 67, 15, 2.1], ['Fesa di tacchino (affettato)', 105, 1, 22, 1.5], ['Fichi', 74, 19, 0.8, 0.3],
  ['Fragole', 32, 7.7, 0.7, 0.3], ['Funghi', 22, 3.3, 3.1, 0.3], ['Gnocchi di patate', 160, 34, 3.5, 0.5],
  ['Grana Padano', 398, 0, 33, 29], ['Kiwi', 61, 15, 1.1, 0.5], ['Latte di soia', 43, 3, 3.3, 1.8],
  ['Lattuga', 15, 2.9, 1.4, 0.2], ['Mais dolce', 96, 21, 3.4, 1.5], ['Melanzane', 25, 6, 1, 0.2],
  ['Mirtilli', 57, 14, 0.7, 0.3], ['Nocciole', 628, 17, 15, 61], ['Olio di cocco', 862, 0, 0, 100],
  ['Olive', 113, 1, 1.2, 11], ['Orzo (crudo)', 354, 73, 12, 2.3], ['Pancetta', 530, 0, 15.1, 52.2],
  ['Peperoni', 31, 6, 1, 0.3], ['Pera', 57, 15, 0.4, 0.1], ['Pesca', 39, 10, 0.9, 0.3],
  ['Piselli', 81, 14, 5.4, 0.4], ['Pizza margherita', 255, 35.5, 12.1, 7.6], ['Polenta (cruda)', 362, 79, 8, 1.5],
  ['Polpo', 82, 2.2, 15, 1], ['Pomodori secchi', 258, 56, 14, 3], ['Prosciutto crudo', 235, 0.1, 27.8, 13.7],
  ['Rucola', 25, 3.7, 2.6, 0.7], ['Salsiccia', 304, 0.6, 15.4, 26.7], ['Sardine', 208, 0, 25, 11],
  ['Sciroppo d\'acero', 260, 67, 0, 0.1], ['Semi di chia', 486, 42, 17, 31], ['Semi di lino', 534, 29, 18, 42],
  ['Skyr', 63, 4, 11, 0.2], ['Spaghetti (crudi)', 371, 75, 13, 1.5], ['Spinaci', 23, 3.6, 2.9, 0.4],
  ['Tofu', 76, 1.9, 8, 4.8], ['Uva', 69, 18, 0.7, 0.2], ['Wurstel', 290, 2, 12, 26],
  ['Zucchine', 17, 3.1, 1.2, 0.3], ['Zucca', 26, 6.5, 1, 0.1], ['Zucchero', 387, 100, 0, 0],
  ['Milk Pro (Müller)', 66, 5.8, 10, 0.2], ['High Protein Pudding', 76, 5.5, 10, 1.5],
  ['High Protein Drink', 65, 5, 10, 0.3], ['Barretta proteica', 350, 35, 32, 10],
  ['Skyr drink', 62, 6, 9, 0.2], ['Fiocchi di latte light', 72, 3, 12, 0.8],
  ['Yogurt proteico', 60, 4, 10, 0.2], ['Budino proteico', 76, 5.5, 10, 1.5],
  ['Pancake proteici (mix)', 340, 40, 30, 5], ['Crema proteica spalmabile', 480, 38, 22, 26],
  ['Biscotti proteici', 430, 45, 22, 17], ['Gelato proteico', 150, 18, 8, 5],
  ['Latte proteico', 65, 5, 10, 0.3], ['Formaggio spalmabile light', 110, 4, 9, 6],
  ['Mortadella', 311, 3, 16, 27], ['Salame', 384, 1.1, 25.4, 31], ['Speck', 300, 1, 28, 20],
  ['Focaccia', 280, 45, 8, 7], ['Grissini', 431, 72, 13, 9], ['Cracker integrali', 400, 62, 11, 12],
  ['Torta / crostata', 419, 64.3, 4.5, 15.5], ['Brioche', 406, 45, 8, 21], ['Nutella', 539, 57, 6, 31],
  ['Marmellata light', 140, 32, 0.4, 0.1], ['Succo di frutta', 56, 14.5, 0.3, 0.1],
  ['Coca-Cola', 42, 11, 0, 0], ['Birra', 43, 3.6, 0.5, 0], ['Vino rosso', 85, 2.6, 0.1, 0],
  ['Ketchup', 112, 27, 1.3, 0.1], ['Maionese', 680, 0.6, 1, 75], ['Maionese light', 260, 8, 1, 25],
  ['Salsa yogurt', 149, 7.3, 1.5, 12.4], ['Pesto', 460, 6, 5, 46], ['Sugo di pomodoro', 29, 5.3, 1.4, 0.3],
  ['Lasagne', 170, 16, 8, 8], ['Tortellini', 300, 45, 12, 7], ['Ravioli', 260, 40, 10, 6],
  ['Hamburger di manzo', 246, 0, 21, 18], ['Cotoletta di pollo', 224, 15, 14, 12],
  ['Nuggets di pollo', 228, 16, 14, 12], ['Patatine fritte', 312, 41, 3.4, 15],
  ['Popcorn', 387, 78, 13, 4.5], ['Frutta secca mista', 642, 12, 17, 57],
  ['Biscotti dell\'infanzia', 419, 76.6, 8.9, 8], ['Cereali per colazione', 378, 84, 7, 0.9],
  ['Muesli', 380, 66, 10, 8], ['Hamburger di pollo', 138, 2.8, 18, 6.1], ['Hamburger di tacchino', 143, 2.9, 16, 7.5],
  ['Petto di tacchino', 135, 0, 29, 1], ['Carne bianca magra', 116, 0, 20, 4], ['Coniglio magro', 140, 0, 28, 3],
  ['Vitello magro', 160, 0, 30, 4], ['Cavallo magro', 135, 0, 28, 2], ['Fesa di pollo (affettato)', 110, 1, 23, 1.5],
  ['Prosciutto crudo magro', 180, 0.5, 30, 6], ['Filetti di pesce azzurro', 170, 0.5, 17, 11.1],
  ['Tonno a filetti', 180, 0, 26, 8], ['Salmone a filetti', 208, 0, 20, 13], ['Salmone al naturale', 170, 0, 24, 7],
  ['Sgombro', 205, 0, 19, 14], ['Pesce spada', 120, 0, 23, 3], ['Calamari', 92, 3, 16, 1.4],
  ['Uova sode', 155, 1.1, 13, 11], ['Yogurt bianco', 61, 4.7, 3.5, 3.3], ['Yogurt magro', 45, 5, 4, 0.5],
  ['Yogurt alla frutta', 85, 13, 3.5, 1.5], ['Milk Pro budino proteico', 66, 5.8, 10, 0.2],
  ['Milk Pro drink proteico', 65, 5, 10, 0.3], ['Formaggi molli', 281, 1.9, 16.1, 23.3],
  ['Formaggi freschi', 253, 0.7, 18.7, 19.5], ['Ricotta magra', 74, 3.6, 8.3, 2.9], ['Fior di latte', 250, 3, 18, 19],
  ['Olio di semi di lino', 884, 0, 0, 100], ['Anacardi', 553, 30, 18, 44], ['Arachidi', 567, 16, 26, 49],
  ['Pistacchi', 560, 28, 20, 45], ['Burro di mandorle', 614, 19, 21, 56],
  ['Burrata', 290, 2, 16, 24], ['Stracciatella', 300, 2, 14, 26], ['Scamorza', 330, 1, 25, 25],
  ['Provola', 320, 2, 25, 24], ['Caciocavallo', 430, 1, 35, 32], ['Pecorino romano', 387, 3, 26, 32],
  ['Gorgonzola', 353, 2, 19, 29], ['Taleggio', 310, 1, 19, 25], ['Fontina', 389, 1, 26, 31],
  ['Emmental', 380, 1, 28, 29], ['Formaggio a fette', 300, 4, 18, 23], ['Robiola', 300, 3, 12, 27],
  ['Stracchino', 300, 2, 14, 26], ['Crescenza', 290, 2, 14, 25], ['Mozzarella light', 160, 3, 20, 7],
  ['Mozzarella di bufala', 280, 1, 15, 24], ['Skyr alla frutta', 75, 9, 9, 0.2], ['Kefir', 55, 4, 3.5, 2],
  ['Latte parzialmente scremato', 46, 5, 3.3, 1.6], ['Latte di mandorla', 24, 3, 0.5, 1.1], ['Latte di avena', 47, 7, 1, 1.5],
  ['Latte di riso', 50, 10, 0.3, 1], ['Panna da cucina', 195, 3, 2.5, 19], ['Panna leggera', 120, 4, 3, 10],
  ['Pasta integrale (cruda)', 348, 66, 14, 2.5], ['Riso basmati (crudo)', 360, 79, 7, 0.6], ['Riso venere (crudo)', 350, 72, 8, 2],
  ['Riso integrale (crudo)', 362, 76, 8, 2.7], ['Pasta di legumi (cruda)', 340, 48, 24, 5], ['Noodles (crudi)', 350, 72, 11, 2],
  ['Pane ai cereali', 260, 42, 11, 4], ['Pane di segale', 259, 48, 9, 3], ['Baguette', 270, 54, 9, 2],
  ['Panino all\'olio', 290, 50, 9, 6], ['Pane proteico', 260, 25, 22, 7], ['Corn flakes', 380, 84, 7, 1],
  ['Fiocchi di mais', 380, 84, 7, 1], ['Granola', 450, 62, 10, 18], ['Porridge di avena', 110, 18, 4, 2],
  ['Bulgur (crudo)', 342, 76, 12, 1.3], ['Miglio (crudo)', 378, 73, 11, 4], ['Cous cous integrale', 347, 64, 13, 2.3],
  ['Fette biscottate integrali', 390, 68, 12, 6], ['Gallette di mais', 380, 82, 7, 2], ['Gallette proteiche', 360, 55, 22, 5],
  ['Salmone affumicato', 180, 0, 22, 10], ['Trota', 140, 0, 20, 6], ['Branzino', 97, 0, 18, 2],
  ['Spigola', 97, 0, 18, 2], ['Nasello', 90, 0, 17, 1.5], ['Platessa', 90, 0, 17, 1.5],
  ['Sogliola', 90, 0, 18, 1], ['Tonno sott\'olio', 200, 0, 25, 11], ['Mackerel', 205, 0, 19, 14],
  ['Alici', 130, 0, 20, 5], ['Acciughe', 130, 0, 20, 5], ['Seppie', 79, 1, 16, 0.7],
  ['Totani', 92, 3, 16, 1.4], ['Vongole', 86, 3, 14, 1], ['Salsiccia di pollo', 173, 1.3, 15, 12],
  ['Straccetti di pollo', 106, 0, 24, 1.1], ['Coscia di pollo', 196, 0, 17.4, 14], ['Ali di pollo', 196, 0, 16.7, 14.3],
  ['Filetto di manzo', 180, 0, 28, 7], ['Bistecca di manzo', 134, 0, 21.8, 5.2], ['Macinato magro', 146, 0, 21.2, 6.8],
  ['Macinato misto', 233, 0.3, 18.7, 17.5], ['Arrosto di tacchino', 131, 0, 29.6, 1.4], ['Polpette di manzo', 234, 5.5, 17, 16],
  ['Polpette di pollo', 137, 4.4, 16, 5.7], ['Seitan', 143, 4, 25, 2], ['Tempeh', 193, 9, 19, 11],
  ['Edamame', 122, 9, 11, 5], ['Hummus', 166, 14, 8, 10], ['Fave cotte', 146, 20.6, 11, 1.3],
  ['Piselli surgelati', 81, 14, 5.4, 0.4], ['Fagiolini', 31, 7, 1.8, 0.2], ['Zucchine grigliate', 20, 3, 1.2, 0.5],
  ['Melanzane grigliate', 35, 6, 1, 1], ['Peperoni grigliati', 43, 7.6, 1.8, 0.1], ['Carciofi', 33, 2.5, 2.7, 0.2],
  ['Finocchi', 31, 7, 1.2, 0.2], ['Sedano', 16, 3, 0.7, 0.2], ['Radicchio', 23, 4, 1.4, 0.2],
  ['Valeriana', 21, 3.6, 2, 0.4], ['Songino', 21, 3.6, 2, 0.4], ['Bietole', 19, 3.7, 1.8, 0.2],
  ['Cavolo nero', 49, 9, 4.3, 0.9], ['Verza', 25, 6, 1.3, 0.1], ['Zucca delica', 29, 3.5, 1.1, 0.1],
  ['Anguria', 30, 8, 0.6, 0.2], ['Melone', 33, 7.4, 0.8, 0.2], ['Albicocche', 48, 11, 1.4, 0.4],
  ['Prugne', 46, 11, 0.7, 0.3], ['Ciliegie', 63, 16, 1.1, 0.2], ['Lamponi', 52, 12, 1.2, 0.7],
  ['More', 43, 10, 1.4, 0.5], ['Mango', 60, 15, 0.8, 0.4], ['Avocado Hass', 160, 9, 2, 15],
  ['Castagne', 200, 44, 2, 1.5], ['Uvetta', 300, 79, 3, 0.5], ['Prugne secche', 240, 64, 2, 0.4],
  ['Albicocche secche', 240, 63, 3, 0.5], ['Semi di zucca', 559, 11, 30, 49], ['Semi di girasole', 584, 20, 21, 51],
  ['Tahina', 595, 21, 17, 54], ['Crema di nocciole', 539, 57, 6, 31], ['Burro chiarificato', 876, 0, 0, 99],
  ['Olio di girasole', 884, 0, 0, 100], ['Olio di arachidi', 884, 0, 0, 100], ['Salsa di soia', 53, 5, 8, 0],
  ['Senape', 66, 5, 4, 4], ['Salsa barbecue', 172, 40, 0.8, 0.6], ['Salsa rosa', 350, 8, 1, 35],
  ['Guacamole', 150, 9, 2, 13], ['Biscotti integrali', 440, 65, 8, 16], ['Biscotti secchi', 450, 72, 7, 14],
  ['Digestive', 480, 62, 7, 22], ['Oreo', 480, 71, 5, 20], ['Pan di stelle', 470, 65, 7, 19],
  ['Kinder cereali', 540, 52, 9, 33], ['Barretta ai cereali', 400, 70, 6, 10], ['Cioccolato al latte', 535, 59, 8, 30],
  ['Cioccolato bianco', 540, 59, 6, 32], ['Gelato alla crema', 210, 28, 3.4, 9.5], ['Gelato al cioccolato', 220, 26, 4, 11],
  ['Sorbetto', 132, 34.2, 0.9, 0], ['Tiramisù', 280, 30, 5, 15], ['Cheesecake', 320, 28, 6, 20],
  ['Panna cotta', 220, 22, 4, 13], ['Budino al cioccolato', 120, 20, 3, 3], ['Yogurt greco 2%', 70, 3, 9.9, 2],
  ['Yogurt greco 5%', 93, 3, 9, 5], ['Proteine isolate', 370, 4, 85, 2], ['Caseina in polvere', 360, 6, 78, 3],
  ['Gainer', 390, 65, 20, 5], ['Bevanda proteica', 65, 5, 10, 0.3], ['Energy drink', 45, 11, 0, 0],
  ['Tè freddo', 30, 7, 0, 0], ['Acqua di cocco', 19, 4, 0.7, 0.2], ['Smoothie alla frutta', 57, 12, 1.1, 0],
  ['Sale', 0, 0, 0, 0],
].map(([nome, kcal, c, p, g]) => arricchisciAlimento({
  nome, kcal, c, p, g,
  fonte: 'Database Vincenzo',
  ...(ALIMENTI_CREA_MAPPATI[nome] || {}),
  ...(OVERRIDE_VINCENZO.find((o) => o.nome === nome) || {}),
}));


// Elenco unico database + personalizzati + temporanei, senza
// doppioni per nome: a parità di nome vince l'ultima lista
// (temporaneo > personalizzato > database), come prima.
export function unisciDatabaseAlimenti(personalizzati = [], temporanei = []) {
  return [...new Map(
    [...ALIMENTI, ...personalizzati.map(arricchisciAlimento), ...temporanei.map(arricchisciAlimento)]
      .map((a) => [a.nome.toLowerCase(), a]),
  ).values()];
}

export function risolutoreAlimenti(alimenti) {
  const perNome = new Map((alimenti || []).map((a) => [a.nome.toLowerCase(), a]));
  return (nome) => perNome.get(String(nome || '').trim().toLowerCase());
}

// Sostituisce/aggiunge un alimento in un elenco (personalizzati o
// temporanei) senza doppioni per nome. Unico percorso per web,
// codice a barre e creazione manuale, in entrambe le sezioni.
export function aggiornaElencoAlimenti(elenco, alimento) {
  return [...(elenco || []).filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento];
}

// Alimento creato a mano dai macro per 100g: kcal calcolate in
// automatico, extra arricchiti/segnalati come per gli altri.
export function creaAlimentoPersonalizzato({ nome, c, p, g }) {
  const numero = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
  const carboidrati = numero(c);
  const proteine = numero(p);
  const grassi = numero(g);
  return arricchisciAlimento({
    nome: String(nome || '').trim(),
    kcal: Math.round(carboidrati * 4 + proteine * 4 + grassi * 9),
    c: carboidrati,
    p: proteine,
    g: grassi,
  });
}
