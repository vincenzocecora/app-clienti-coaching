// Database alimenti condiviso Generatore unico/Database e
// helper comuni sugli alimenti.
import { arricchisciAlimento } from './nutrienti.js';
import { ALIMENTI_CREA_MAPPATI } from './alimenti-crea-mappati.js';
import { OVERRIDE_VINCENZO, CORREZIONI_VERIFICATE } from './alimenti-crea.js';
import { ALIMENTI_AGGIUNTI } from './alimenti-aggiunti.js';
import { ALIMENTI_2000 } from './alimenti-2000.js';
import { ALIMENTI_INTEGRATORI } from './alimenti-integratori.js';
import { firmaNomeAlimento, nomeAlimentoMarca, pulisciNomeBase, validaAlimento } from './regole-alimenti.js';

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

// Voci storiche che sono già prodotti di marca: classificate come
// tali, così in ricerca generica restano dopo l'alimento base
// corrispondente. Il nome mostrato segue la regola unica
// "Alimento/tipo · Marca" (lib/regole-alimenti.js).
const MARCHE_STORICHE = {
  'Milk Pro budino proteico': { tipo: 'marca', marca: 'Müller Milk Pro', alimentoBase: 'Budino proteico' },
  'Milk Pro drink proteico': { tipo: 'marca', marca: 'Müller Milk Pro', alimentoBase: 'Bevanda proteica' },
  'Nutella': { tipo: 'marca', marca: 'Nutella', alimentoBase: 'Crema di nocciole' },
  'Coca-Cola': { tipo: 'marca', marca: 'Coca-Cola', marcaAlias: ['coke'], alimentoBase: 'Bevanda alla cola' },
  'Wasa / cracker': { tipo: 'marca', marca: 'Wasa', alimentoBase: 'Cracker integrali' },
  'Oreo': { tipo: 'marca', marca: 'Oreo', alimentoBase: 'Biscotti secchi' },
  'Kinder cereali': { tipo: 'marca', marca: 'Kinder', alimentoBase: 'Barretta ai cereali' },
};

// Valori per 100g: [kcal, carboidrati, proteine, grassi].
// Database condiviso Generatore unico: 330 voci storiche
// (ricontrollo completo 2026-12-23) più alimenti base e di marca
// aggiunti il 2026-12-24 da CREA/etichette/Open Food Facts,
// più marche Open Food Facts; audit 21 punti Blocco A
// (2026-12-25): duplicati Zymil/Nocciolata eliminati, Zymil
// scremato da etichetta ufficiale inserito, oli di marca
// convertiti da 100ml a 100g, classificazioni e valori estremi
// corretti da fonte: 1991 alimenti totali, nessun riempimento
// inventato per tornare a un numero tondo.
// Valori a crudo per carni/pesci da pesare
// crudi, CREA per i generici, etichette italiane per preparati e
// confezionati, carboidrati disponibili (fibre escluse) ovunque.
// 4 override Vincenzo (Petto di pollo, Sale, Carne bianca magra,
// Mozzarella di bufala) intatti. Le tuple qui sotto sono i valori
// effettivi: nessun vecchio valore mascherato dalla mappa CREA.
// Campi assenti segnalati e stimati, mai zero inventati.
const ALIMENTI_STORICI = [
  ['Avena', 367, 66.8, 8, 7.5], ['Latte intero', 64, 4.9, 3.3, 3.6], ['Latte scremato', 36, 5.3, 3.6, 0.2],
  ['Uova intere', 128, 1.1, 12.4, 8.7], ['Albume', 43, 0.7, 10.7, 0.2], ['Yogurt greco 0%', 51, 4, 9, 0],
  ['Yogurt greco intero', 115, 2, 6.4, 9.1], ['Pane integrale', 224, 44.1, 8.5, 1.3], ['Pane bianco', 268, 59.5, 8.1, 0.5],
  ['Fette biscottate', 387, 75, 11.3, 6], ['Marmellata', 227, 58.7, 0.5, 0.1], ['Miele', 304, 80.3, 0.6, 0],
  ['Banana', 76, 17.4, 1.2, 0.3], ['Mela', 44, 10, 0.2, 0.2], ['Proteine in polvere', 380, 8, 75, 6],
  ['Noci', 702, 5.1, 14.3, 68.1], ['Mandorle', 628, 4.6, 22, 55.3], ['Burro di arachidi', 625, 8, 24.9, 53.7],
  ['Pasta (cruda)', 341, 72.7, 13.5, 1.2], ['Riso (crudo)', 334, 80.4, 6.7, 0.4], ['Patate', 72, 16, 2, 0.1],
  ['Patate dolci', 86, 20, 1.6, 0.1], ['Cous cous (crudo)', 361, 76.5, 13.7, 1.1], ['Quinoa (cruda)', 376, 57.8, 15.4, 8.1],
  ['Petto di pollo', 106, 0, 24, 1.1], ['Tacchino', 107, 0, 24, 1.2], ['Manzo magro', 117, 0, 21.5, 3.4],
  ['Vitello', 107, 0, 20.7, 2.7], ['Maiale magro', 146, 0, 20.7, 7], ['Prosciutto cotto', 138, 1.7, 15.7, 7.6],
  ['Bresaola', 152, 0.4, 33.1, 2], ['Tonno al naturale', 103, 0, 25.1, 0.3], ['Salmone', 185, 1, 18.4, 12],
  ['Merluzzo', 71, 0, 17, 0.3], ['Orata', 121, 1, 20.7, 3.8], ['Gamberi', 71, 2.9, 13.6, 0.6],
  ['Mozzarella', 253, 0.7, 18.7, 19.5], ['Parmigiano', 397, 0, 32.4, 29.7], ['Ricotta', 146, 3.5, 8.8, 10.9],
  ['Fiocchi di latte', 98, 3.1, 10.5, 4.5], ['Olio EVO', 899, 0, 0, 99.9], ['Burro', 758, 1.1, 0.8, 83.4],
  ['Avocado', 238, 1.8, 4.4, 23], ['Verdure miste', 26, 2.6, 2.2, 0.3], ['Pomodoro', 23, 3.5, 1, 0.2],
  ['Insalata', 22, 2.2, 1.8, 0.4], ['Legumi cotti', 117, 17, 7.9, 0.7], ['Ceci cotti', 132, 18.9, 7, 2.4],
  ['Fagioli cotti', 117, 17, 7.9, 0.7], ['Lenticchie cotte', 109, 16.3, 6.9, 0.4], ['Cioccolato fondente', 531, 49.7, 6.6, 33.6],
  ['Gallette di riso', 387, 82, 7, 2.8], ['Wasa / cracker', 360, 65, 10, 7], ['Tortilla / piadina', 293, 49.8, 7.1, 6.9],
  ['Agnello', 159, 0, 20, 8.8], ['Ananas', 42, 10, 0.5, 0], ['Arancia', 37, 7.8, 0.7, 0.2],
  ['Asparagi', 33, 3.3, 3.6, 0.2], ['Barbabietola', 25, 4, 1.1, 0.2], ['Broccoli', 33, 3.1, 3, 0.4],
  ['Carote', 41, 7.6, 1.1, 0.2], ['Cavolfiore', 30, 2.7, 3.2, 0.2], ['Cetriolo', 16, 1.8, 0.7, 0.5],
  ['Cipolla', 28, 5.7, 1, 0.1], ['Cornetto', 403, 54.7, 7.2, 18.3], ['Cozze', 84, 3.4, 11.7, 2.7],
  ['Crema di riso (polvere)', 387, 86, 7.7, 1.2], ['Datteri', 270, 63.1, 2.7, 0.6], ['Farina di avena', 378, 66.3, 12.6, 7.1],
  ['Farro (crudo)', 353, 69.3, 14.6, 2.4], ['Fesa di tacchino (affettato)', 95, 1.5, 20, 1.2], ['Fichi', 63, 14.2, 0.9, 0.2],
  ['Fragole', 30, 5.3, 0.9, 0.4], ['Funghi', 24, 0.8, 3.7, 0.2], ['Gnocchi di patate', 164, 37.9, 3.9, 0.3],
  ['Grana Padano', 392, 0, 33.9, 28.5], ['Kiwi', 48, 9, 1.2, 0.6], ['Latte di soia', 32, 0.8, 2.9, 1.9],
  ['Lattuga', 22, 2.2, 1.8, 0.4], ['Mais dolce', 105, 20.5, 3.4, 1.3], ['Melanzane', 23, 2.6, 1, 0.4],
  ['Mirtilli', 49, 10.1, 0.9, 0.2], ['Nocciole', 671, 6.1, 13.8, 64.1], ['Olio di cocco', 899, 0, 0, 99.9],
  ['Olive', 113, 1, 1.2, 11], ['Orzo (crudo)', 346, 73.7, 9.4, 1.5], ['Pancetta', 530, 0, 15.1, 52.2],
  ['Peperoni', 26, 4.2, 0.9, 0.3], ['Pera', 43, 8.8, 0.3, 0.1], ['Pesca', 28, 5.8, 0.7, 0.3],
  ['Piselli', 64, 6.5, 5.5, 0.6], ['Pizza margherita', 255, 35.5, 12.1, 7.6], ['Polenta (cruda)', 323, 72.7, 8, 0.7],
  ['Polpo', 57, 1.4, 10.6, 1], ['Pomodori secchi', 258, 43.7, 14, 3], ['Prosciutto crudo', 224, 0, 26.9, 12.9],
  ['Rucola', 30, 3.9, 2.6, 0.3], ['Salsiccia', 304, 0.6, 15.4, 26.7], ['Sardine', 225, 1.5, 20.3, 15.4],
  ['Sciroppo d\'acero', 260, 67, 0, 0.1], ['Semi di chia', 486, 7.7, 17, 31], ['Semi di lino', 534, 1.6, 18, 42],
  ['Skyr', 63, 4, 11, 0.2], ['Spaghetti (crudi)', 341, 72.7, 13.5, 1.2], ['Spinaci', 35, 2.9, 3.4, 0.7],
  ['Tofu', 135, 1, 14, 8], ['Uva', 64, 15.6, 0.5, 0.1], ['Wurstel', 259, 0.3, 14.6, 22.2],
  ['Zucchine', 16, 1.7, 1.5, 0.1], ['Zucca', 29, 3.5, 1.1, 0.1], ['Zucchero', 392, 100, 0, 0],
  ['High Protein Pudding', 76, 5.5, 10, 1.5],
  ['High Protein Drink', 65, 5, 10, 0.3], ['Barretta proteica', 350, 35, 32, 10],
  ['Skyr drink', 62, 6, 9, 0.2], ['Fiocchi di latte light', 72, 3, 12, 0.8],
  ['Yogurt proteico', 60, 4, 10, 0.2], ['Budino proteico', 76, 5.5, 10, 1.5],
  ['Pancake proteici (mix)', 353, 45, 35, 2.5], ['Crema proteica spalmabile', 480, 38, 22, 26],
  ['Biscotti proteici', 430, 45, 22, 17], ['Gelato proteico', 150, 18, 8, 5],
  ['Latte proteico', 65, 5, 10, 0.3], ['Formaggio spalmabile light', 110, 4, 9, 6],
  ['Mortadella', 288, 0, 15.7, 25], ['Salame', 384, 1.1, 25.4, 31], ['Speck', 299, 1.2, 30.7, 19.1],
  ['Focaccia', 280, 45, 8, 7], ['Grissini', 421, 65.1, 11.3, 13.9], ['Cracker integrali', 402, 61.7, 12, 11.4],
  ['Torta / crostata', 419, 64.3, 4.5, 15.5], ['Brioche', 362, 38, 8.3, 20.3], ['Nutella', 539, 57.5, 6.3, 30.9],
  ['Marmellata light', 140, 32, 0.4, 0.1], ['Succo di frutta', 56, 14.5, 0.3, 0.1],
  ['Coca-Cola', 42, 10.6, 0, 0], ['Birra', 34, 3.5, 0.2, 0], ['Vino rosso', 75, 0, 0, 0],
  ['Ketchup', 100, 24, 2.1, 0.1], ['Maionese', 655, 2.1, 4.3, 70], ['Maionese light', 260, 8, 1, 25],
  ['Salsa yogurt', 149, 7.3, 1.5, 12.4], ['Pesto', 250, 1.8, 11, 21.8], ['Sugo di pomodoro', 74, 3.6, 1.3, 5.7],
  ['Lasagne', 196, 13.4, 11.7, 10.8], ['Tortellini', 302, 49.9, 12.2, 7.1], ['Ravioli', 265, 40.7, 10.6, 7.3],
  ['Hamburger di manzo', 246, 0, 21, 18], ['Cotoletta di pollo', 235, 18, 12, 13],
  ['Nuggets di pollo', 253, 24, 14, 11], ['Patatine fritte', 283, 37.6, 3.3, 13.7],
  ['Popcorn', 387, 63.3, 13, 4.5], ['Frutta secca mista', 642, 12, 17, 57],
  ['Biscotti dell\'infanzia', 419, 76.6, 8.9, 8], ['Cereali per colazione', 378, 84, 7, 0.9],
  ['Muesli', 374, 71.7, 9.7, 6], ['Hamburger di pollo', 138, 2.8, 18, 6.1], ['Hamburger di tacchino', 143, 2.9, 16, 7.5],
  ['Petto di tacchino', 107, 0, 24, 1.2], ['Carne bianca magra', 116, 0, 20, 4], ['Coniglio magro', 118, 0, 19.9, 4.3],
  ['Vitello magro', 107, 0, 20.7, 2.7], ['Cavallo magro', 106, 0.7, 23.5, 1], ['Fesa di pollo (affettato)', 100, 1, 21, 1.5],
  ['Prosciutto crudo magro', 159, 0, 29.3, 4.6], ['Filetti di pesce azzurro', 170, 0.5, 17, 11.1],
  ['Tonno a filetti', 192, 0, 25.2, 10.1], ['Salmone a filetti', 185, 1, 18.4, 12], ['Salmone al naturale', 192, 1, 21.1, 11.5],
  ['Sgombro', 170, 0.5, 17, 11.1], ['Pesce spada', 135, 0, 20, 5.5], ['Calamari', 68, 0.6, 12.6, 1.7],
  ['Uova sode', 128, 1.1, 12.4, 8.7], ['Yogurt bianco', 66, 4.3, 3.8, 3.9], ['Yogurt magro', 36, 4, 3.3, 0.9],
  ['Yogurt alla frutta', 80, 10.5, 3.4, 2.8], ['Milk Pro budino proteico', 85, 7.5, 10, 1.5],
  ['Milk Pro drink proteico', 65, 5, 10, 0.3], ['Formaggi molli', 281, 1.9, 16.1, 23.3],
  ['Formaggi freschi', 253, 0.7, 18.7, 19.5], ['Ricotta magra', 74, 3.6, 8.3, 2.9], ['Fior di latte', 268, 0.7, 20.6, 20.3],
  ['Olio di semi di lino', 884, 0, 0, 100], ['Anacardi', 604, 33, 15, 46], ['Arachidi', 620, 8.5, 29, 50],
  ['Pistacchi', 629, 8.1, 18.1, 56.1], ['Burro di mandorle', 614, 8.7, 21, 56],
  ['Burrata', 250, 1.5, 11.5, 21], ['Stracciatella', 250, 2, 9.5, 22.5], ['Scamorza', 334, 1, 25, 25.6],
  ['Provola', 320, 2, 25, 24], ['Caciocavallo', 431, 2.3, 35.7, 31.1], ['Pecorino romano', 409, 1.8, 26, 33.1],
  ['Gorgonzola', 324, 1, 19.1, 27.1], ['Taleggio', 315, 0.9, 19, 26.2], ['Fontina', 361, 0.8, 24.5, 28.9],
  ['Emmental', 403, 3.6, 28.5, 30.6], ['Formaggio a fette', 224, 4.5, 17, 14], ['Robiola', 310, 2, 7, 30],
  ['Stracchino', 310, 2.6, 14, 27], ['Crescenza', 281, 1.9, 16.1, 23.3], ['Mozzarella light', 160, 1, 18, 9.4],
  ['Mozzarella di bufala', 280, 1, 15, 24], ['Skyr alla frutta', 75, 9, 9, 0.2], ['Kefir', 52, 4.4, 3.4, 2.4],
  ['Latte parzialmente scremato', 46, 5, 3.5, 1.5], ['Latte di mandorla', 24, 3, 0.5, 1.1], ['Latte di avena', 47, 7, 1, 1.5],
  ['Latte di riso', 50, 10, 0.3, 1], ['Panna da cucina', 233, 4, 2.7, 23], ['Panna leggera', 140, 4.4, 2.8, 12.5],
  ['Pasta integrale (cruda)', 330, 64.8, 13.3, 2.2], ['Riso basmati (crudo)', 367, 82.9, 9, 1.9], ['Riso venere (crudo)', 355, 80.4, 7.8, 1.3],
  ['Riso integrale (crudo)', 341, 77.4, 7.5, 1.9], ['Pasta di legumi (cruda)', 340, 48, 24, 5], ['Noodles (crudi)', 350, 72, 11, 2],
  ['Pane ai cereali', 260, 42, 11, 4], ['Pane di segale', 228, 45.4, 8.3, 1.7], ['Baguette', 270, 54, 9, 2],
  ['Panino all\'olio', 288, 52.6, 7.7, 5.8], ['Pane proteico', 260, 25, 22, 7], ['Corn flakes', 367, 87.4, 6.6, 0.8],
  ['Fiocchi di mais', 367, 87.4, 6.6, 0.8], ['Granola', 450, 62, 10, 18], ['Porridge di avena', 110, 18, 4, 2],
  ['Bulgur (crudo)', 342, 63.5, 12, 1.3], ['Miglio (crudo)', 342, 67.8, 11, 4.2], ['Cous cous integrale', 347, 64, 13, 2.3],
  ['Fette biscottate integrali', 394, 63, 14.2, 10], ['Gallette di mais', 380, 82, 7, 2], ['Gallette proteiche', 360, 55, 22, 5],
  ['Salmone affumicato', 147, 1.2, 25.4, 4.5], ['Trota', 86, 0, 14.7, 3], ['Branzino', 82, 0.6, 16.5, 1.5],
  ['Spigola', 82, 0.6, 16.5, 1.5], ['Nasello', 71, 0, 17, 0.3], ['Platessa', 82, 0, 17, 1.5],
  ['Sogliola', 83, 0.8, 16.9, 1.4], ['Tonno sott\'olio', 192, 0, 25.2, 10.1], ['Mackerel', 170, 0.5, 17, 11.1],
  ['Alici', 96, 1.5, 16.8, 2.6], ['Acciughe', 96, 1.5, 16.8, 2.6], ['Seppie', 72, 0.7, 14, 1.5],
  ['Totani', 72, 0.7, 14, 1.5], ['Vongole', 65, 3.9, 9.8, 1.2], ['Salsiccia di pollo', 173, 1.3, 15, 12],
  ['Straccetti di pollo', 106, 0, 24, 1.1], ['Coscia di pollo', 196, 0, 17.4, 14], ['Ali di pollo', 196, 0, 16.7, 14.3],
  ['Filetto di manzo', 127, 0, 20.5, 5], ['Bistecca di manzo', 134, 0, 21.8, 5.2], ['Macinato magro', 146, 0, 21.2, 6.8],
  ['Macinato misto', 233, 0.3, 18.7, 17.5], ['Arrosto di tacchino', 131, 0, 29.6, 1.4], ['Polpette di manzo', 234, 5.5, 17, 16],
  ['Polpette di pollo', 137, 4.4, 16, 5.7], ['Seitan', 140, 5, 25, 1.5], ['Tempeh', 192, 2.1, 20.3, 10.8],
  ['Edamame', 121, 3.7, 11.9, 5.2], ['Hummus', 168, 9.4, 6.2, 11], ['Fave cotte', 146, 20.6, 11, 1.3],
  ['Piselli surgelati', 61, 6.5, 5.4, 0.3], ['Fagiolini', 24, 2.4, 2.1, 0.1], ['Zucchine grigliate', 75, 5.5, 4.3, 3.8],
  ['Melanzane grigliate', 39, 5.4, 1.3, 0.7], ['Peperoni grigliati', 43, 7.6, 1.8, 0.1], ['Carciofi', 33, 2.5, 2.7, 0.2],
  ['Finocchi', 15, 1.5, 1.2, 0.2], ['Sedano', 23, 2.4, 2.3, 0.2], ['Radicchio', 19, 1.6, 1.4, 0.1],
  ['Valeriana', 21, 3.6, 2, 0.4], ['Songino', 21, 3.6, 2, 0.4], ['Bietole', 15, 1.8, 1.3, 0.1],
  ['Cavolo nero', 49, 9, 4.3, 0.9], ['Verza', 29, 3.8, 2, 0.1], ['Zucca delica', 29, 3.5, 1.1, 0.1],
  ['Anguria', 16, 3.7, 0.4, 0.2], ['Melone', 33, 7.4, 0.8, 0.2], ['Albicocche', 42, 9.8, 0.4, 0.1],
  ['Prugne', 45, 10.5, 0.5, 0.1], ['Ciliegie', 48, 11, 0.8, 0.1], ['Lamponi', 49, 6.5, 1, 0.6],
  ['More', 42, 8.1, 1.3, 0.5], ['Mango', 56, 12.6, 1, 0.2], ['Avocado Hass', 238, 1.8, 4.4, 23],
  ['Castagne', 174, 36.7, 2.9, 1.7], ['Uvetta', 293, 72, 1.9, 0.6], ['Prugne secche', 236, 55, 2.2, 0.5],
  ['Albicocche secche', 286, 66.5, 5, 0.5], ['Semi di zucca', 559, 4.7, 30, 49], ['Semi di girasole', 584, 11.4, 21, 51],
  ['Tahina', 595, 11.7, 17, 54], ['Crema di nocciole', 537, 58.1, 6.9, 32.4], ['Burro chiarificato', 876, 0, 0, 99],
  ['Olio di girasole', 899, 0, 0, 99.9], ['Olio di arachidi', 899, 0, 0, 99.9], ['Salsa di soia', 66, 8.3, 8.7, 0],
  ['Senape', 66, 5, 4, 4], ['Salsa barbecue', 172, 40, 0.8, 0.6], ['Salsa rosa', 350, 8, 1, 35],
  ['Guacamole', 150, 9, 2, 13], ['Biscotti integrali', 419, 70.8, 7.8, 12.3], ['Biscotti secchi', 404, 80.4, 6.6, 7.9],
  ['Digestive', 480, 62, 7, 22], ['Oreo', 480, 71, 5, 20],
  ['Kinder cereali', 540, 52, 9, 33], ['Barretta ai cereali', 400, 70, 6, 10], ['Cioccolato al latte', 552, 50.5, 7.3, 36.3],
  ['Cioccolato bianco', 540, 59, 6, 32], ['Gelato alla crema', 210, 28, 3.4, 9.5], ['Gelato al cioccolato', 173, 25.3, 3.6, 7.1],
  ['Sorbetto', 132, 34.2, 0.9, 0], ['Tiramisù', 280, 30, 5, 15], ['Cheesecake', 320, 28, 6, 20],
  ['Panna cotta', 220, 22, 4, 13], ['Budino al cioccolato', 120, 20, 3, 3], ['Yogurt greco 2%', 70, 3, 9.9, 2],
  ['Yogurt greco 5%', 93, 3, 9, 5], ['Proteine isolate', 360, 0, 90, 0], ['Caseina in polvere', 360, 6, 78, 3],
  ['Gainer', 390, 65, 20, 5], ['Bevanda proteica', 65, 5, 10, 0.3], ['Energy drink', 45, 11, 0, 0],
  ['Tè freddo', 30, 7, 0, 0], ['Acqua di cocco', 19, 4, 0.7, 0.2], ['Smoothie alla frutta', 57, 12, 1.1, 0],
  ['Sale', 0, 0, 0, 0],
].map(([nome, kcal, c, p, g]) => arricchisciAlimento({
  nome, kcal, c, p, g,
  fonte: 'Database Vincenzo',
  tipo: 'base',
  ...(ALIMENTI_CREA_MAPPATI[nome] || {}),
  ...(CORREZIONI_VERIFICATE[nome] || {}),
  ...(OVERRIDE_VINCENZO.find((o) => o.nome === nome) || {}),
  ...(MARCHE_STORICHE[nome] || {}),
}));


// Regola unica nomi database: basi senza marcatore "crudo"
// (Prosciutto crudo resta), marche "Alimento/tipo · Marca".
// `nomePrecedente` conserva il nome prima dell'audit solo per
// risolvere snapshot vecchi incompleti; gli snapshot completi
// salvati non vengono mai riscritti (lib/giornate-salvate.js
// scarta nomePrecedente dallo snapshot).
function normalizzaVoceDatabase(alimento) {
  if (alimento.tipo === 'marca' && alimento.marca) {
    const alimentoBase = pulisciNomeBase(alimento.alimentoBase || '');
    const nome = nomeAlimentoMarca({ nome: alimento.nome, marca: alimento.marca, alimentoBase });
    return {
      ...alimento,
      nome,
      alimentoBase,
      ...(nome !== alimento.nome ? { nomePrecedente: alimento.nome } : {}),
    };
  }
  const nome = pulisciNomeBase(alimento.nome);
  return {
    ...alimento,
    nome,
    ...(nome !== alimento.nome ? { nomePrecedente: alimento.nome } : {}),
  };
}

export const ALIMENTI = [
  ...ALIMENTI_STORICI,
  ...ALIMENTI_AGGIUNTI.map(arricchisciAlimento),
  ...ALIMENTI_2000.map(arricchisciAlimento),
  ...ALIMENTI_INTEGRATORI.map(arricchisciAlimento),
].map((a) => arricchisciAlimento(normalizzaVoceDatabase(a)));

export const NOMI_ALIMENTI_BASE = ALIMENTI
  .filter((a) => a.tipo === 'base')
  .map((a) => a.nome);


// Elenco unico database + personalizzati + temporanei, senza
// doppioni per nome: a parità di nome vince l'ultima lista
// (temporaneo > personalizzato > database), come prima.
export function unisciDatabaseAlimenti(personalizzati = [], temporanei = []) {
  return [...new Map(
    [...ALIMENTI, ...personalizzati.map(arricchisciAlimento), ...temporanei.map(arricchisciAlimento)]
      .map((a) => [a.nome.toLowerCase(), a]),
  ).values()];
}

// Nomi vecchi di duplicati eliminati nell'audit: puntano alla
// voce rimasta, così snapshot incompleti vecchi si risolvono
// senza riscrivere snapshot completi.
const ALIAS_SNAPSHOT_VECCHI = {
  'milk pro (müller)': 'Budino proteico · Müller Milk Pro',
  'pan di stelle': 'Biscotti secchi Pan Stelle · Mulino Bianco',
  'mutti passata (passata di pomodoro)': 'Passata di pomodoro · Mutti',
  'bauli il croissant cioccolato (cioccolato al latte)': 'Cornetto cioccolato · Bauli',
  'bauli il croissant albicocca (merendina farcita)': 'Cornetto Albicocca · Bauli',
  'bauli panettone classico (pane in cassetta bianco)': 'Panettone Classico · Bauli',
  'bauli il panettone classico (pane in cassetta bianco)': 'Panettone Classico · Bauli',
  'parmalat zymil latte 1% (senza lattosio)': 'Latte parzialmente scremato · Parmalat Zymil',
  'parmalat zymil latte scremato (senza lattosio)': 'Latte scremato · Parmalat Zymil',
};

export function risolutoreAlimenti(alimenti) {
  const elenco = alimenti || [];
  const perNome = new Map(elenco.map((a) => [a.nome.toLowerCase(), a]));
  // Snapshot vecchi: nome precedente esatto prima, poi firma a
  // parole (vecchio formato "Marca Prodotto (base cruda)" e nuovo
  // "Base Prodotto · Marca" hanno la stessa firma). In caso di
  // firma ambigua non si indovina: resta non risolto.
  const perPrecedente = new Map();
  const perFirma = new Map();
  elenco.forEach((a) => {
    if (a.nomePrecedente) perPrecedente.set(a.nomePrecedente.toLowerCase(), a);
    const firma = firmaNomeAlimento(a.nome);
    if (firma) perFirma.set(firma, perFirma.has(firma) ? null : a);
  });
  return (nome) => {
    const chiave = String(nome || '').trim().toLowerCase();
    const alias = ALIAS_SNAPSHOT_VECCHI[chiave];
    return perNome.get(chiave) || perPrecedente.get(chiave)
      || (alias ? perNome.get(alias.toLowerCase()) : undefined)
      || perFirma.get(firmaNomeAlimento(nome)) || undefined;
  };
}

// Sostituisce/aggiunge un alimento in un elenco (personalizzati o
// temporanei) senza doppioni per nome. Unico percorso per web,
// codice a barre e creazione manuale, in entrambe le sezioni.
export function aggiornaElencoAlimenti(elenco, alimento) {
  return [...(elenco || []).filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento];
}

// Alimento creato a mano dai macro per 100g: validazione unica
// (precisione conservata, plausibilità, tipo/base/fonte), kcal
// calcolate dalla formula senza arrotondamento dei macro.
// Ritorna { alimento, errori }: con errori alimento è null.
export function creaAlimentoPersonalizzato({ nome, c, p, g }) {
  const { alimento, errori } = validaAlimento(
    { nome, c, p, g },
    { origine: 'manuale', basi: NOMI_ALIMENTI_BASE },
  );
  return { alimento: alimento ? arricchisciAlimento(alimento) : null, errori };
}
