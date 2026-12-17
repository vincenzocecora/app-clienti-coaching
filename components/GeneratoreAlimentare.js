'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { kcalDaMacro } from '../lib/scheda';
import { arricchisciAlimento } from '../lib/nutrienti';
import { ALIMENTI_CREA_MAPPATI } from '../lib/alimenti-crea-mappati';
import { OVERRIDE_VINCENZO } from '../lib/alimenti-crea';
import Tendina from './Tendina';
import CercaSulWeb from './CercaSulWeb';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import SwipeElimina from './SwipeElimina';

// Clic su grammatura o barra Cerca alimento: seleziona tutto il
// testo presente, così si scrive subito sopra quello già inserito.
function selezionaGrammatura(e) {
  const campoGrammi = e.currentTarget;
  requestAnimationFrame(() => {
    try {
      campoGrammi.select();
      campoGrammi.setSelectionRange(0, campoGrammi.value.length);
    } catch { /* selezione non disponibile: il campo resta modificabile */ }
  });
}

// Valori per 100g: [kcal, carboidrati, proteine, grassi].
// Database condiviso Generatore/Calcolatrice: le 189 voci generiche
// mappate in lib/alimenti-crea-mappati.js usano i valori CREA
// (K/C/P/G ed extra dove presenti; campi CREA assenti segnalati in
// valoriMancanti e valore attuale/stima conservati). Ambigui,
// assenti in CREA, commerciali/proteici e override Vincenzo
// (Petto di pollo, Sale, Mozzarella di bufala) restano con i valori
// qui sotto; gli override hanno priorità anche sulle voci CREA.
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
  ['Vitello', 172, 0, 31, 5], ['Maiale magro', 242, 0, 27, 14], ['Prosciutto cotto', 145, 1, 21, 6],
  ['Bresaola', 151, 0, 33, 2], ['Tonno al naturale', 116, 0, 26, 1], ['Salmone', 208, 0, 20, 13],
  ['Merluzzo', 82, 0, 18, 0.7], ['Orata', 96, 0, 20, 1.5], ['Gamberi', 99, 0.2, 24, 0.3],
  ['Mozzarella', 280, 3, 18, 22], ['Parmigiano', 431, 4, 38, 29], ['Ricotta', 174, 3, 11, 13],
  ['Fiocchi di latte', 98, 3.4, 11, 4.3], ['Olio EVO', 884, 0, 0, 100], ['Burro', 717, 0.1, 0.9, 81],
  ['Avocado', 160, 9, 2, 15], ['Verdure miste', 25, 5, 1.5, 0.2], ['Pomodoro', 18, 3.9, 0.9, 0.2],
  ['Insalata', 15, 2.9, 1.4, 0.2], ['Legumi cotti', 116, 20, 9, 0.5], ['Ceci cotti', 164, 27, 9, 2.6],
  ['Fagioli cotti', 127, 23, 9, 0.5], ['Lenticchie cotte', 116, 20, 9, 0.4], ['Cioccolato fondente', 546, 61, 5, 31],
  ['Gallette di riso', 387, 82, 7, 2.8], ['Wasa / cracker', 360, 65, 10, 7], ['Tortilla / piadina', 300, 50, 8, 8],
  ['Agnello', 294, 0, 25, 21], ['Ananas', 50, 13, 0.5, 0.1], ['Arancia', 47, 12, 0.9, 0.1],
  ['Asparagi', 20, 3.9, 2.2, 0.1], ['Barbabietola', 43, 10, 1.6, 0.2], ['Broccoli', 34, 6.6, 2.8, 0.4],
  ['Carote', 41, 10, 0.9, 0.2], ['Cavolfiore', 25, 5, 1.9, 0.3], ['Cetriolo', 15, 3.6, 0.7, 0.1],
  ['Cipolla', 40, 9, 1.1, 0.1], ['Cornetto', 406, 45, 8, 21], ['Cozze', 86, 3.7, 12, 2.2],
  ['Crema di riso (polvere)', 380, 85, 7, 1], ['Datteri', 282, 75, 2.5, 0.4], ['Farina di avena', 389, 66, 17, 7],
  ['Farro (crudo)', 335, 67, 15, 2.1], ['Fesa di tacchino (affettato)', 105, 1, 22, 1.5], ['Fichi', 74, 19, 0.8, 0.3],
  ['Fragole', 32, 7.7, 0.7, 0.3], ['Funghi', 22, 3.3, 3.1, 0.3], ['Gnocchi di patate', 160, 34, 3.5, 0.5],
  ['Grana Padano', 398, 0, 33, 29], ['Kiwi', 61, 15, 1.1, 0.5], ['Latte di soia', 43, 3, 3.3, 1.8],
  ['Lattuga', 15, 2.9, 1.4, 0.2], ['Mais dolce', 96, 21, 3.4, 1.5], ['Melanzane', 25, 6, 1, 0.2],
  ['Mirtilli', 57, 14, 0.7, 0.3], ['Nocciole', 628, 17, 15, 61], ['Olio di cocco', 862, 0, 0, 100],
  ['Olive', 115, 6, 0.8, 11], ['Orzo (crudo)', 354, 73, 12, 2.3], ['Pancetta', 458, 1.4, 12, 45],
  ['Peperoni', 31, 6, 1, 0.3], ['Pera', 57, 15, 0.4, 0.1], ['Pesca', 39, 10, 0.9, 0.3],
  ['Piselli', 81, 14, 5.4, 0.4], ['Pizza margherita', 266, 33, 11, 10], ['Polenta (cruda)', 362, 79, 8, 1.5],
  ['Polpo', 82, 2.2, 15, 1], ['Pomodori secchi', 258, 56, 14, 3], ['Prosciutto crudo', 241, 0.5, 27, 14],
  ['Rucola', 25, 3.7, 2.6, 0.7], ['Salsiccia', 301, 1.4, 12, 27], ['Sardine', 208, 0, 25, 11],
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
  ['Mortadella', 311, 3, 16, 27], ['Salame', 336, 2, 22, 27], ['Speck', 300, 1, 28, 20],
  ['Focaccia', 280, 45, 8, 7], ['Grissini', 431, 72, 13, 9], ['Cracker integrali', 400, 62, 11, 12],
  ['Torta / crostata', 380, 58, 5, 15], ['Brioche', 406, 45, 8, 21], ['Nutella', 539, 57, 6, 31],
  ['Marmellata light', 140, 32, 0.4, 0.1], ['Succo di frutta', 45, 11, 0.5, 0.1],
  ['Coca-Cola', 42, 11, 0, 0], ['Birra', 43, 3.6, 0.5, 0], ['Vino rosso', 85, 2.6, 0.1, 0],
  ['Ketchup', 112, 27, 1.3, 0.1], ['Maionese', 680, 0.6, 1, 75], ['Maionese light', 260, 8, 1, 25],
  ['Salsa yogurt', 90, 6, 3, 6], ['Pesto', 460, 6, 5, 46], ['Sugo di pomodoro', 29, 5.3, 1.4, 0.3],
  ['Lasagne', 170, 16, 8, 8], ['Tortellini', 300, 45, 12, 7], ['Ravioli', 260, 40, 10, 6],
  ['Hamburger di manzo', 246, 0, 21, 18], ['Cotoletta di pollo', 220, 12, 18, 11],
  ['Nuggets di pollo', 260, 15, 15, 15], ['Patatine fritte', 312, 41, 3.4, 15],
  ['Popcorn', 387, 78, 13, 4.5], ['Frutta secca mista', 600, 25, 15, 50],
  ['Biscotti dell\'infanzia', 430, 75, 7, 10], ['Cereali per colazione', 380, 84, 7, 1.5],
  ['Muesli', 380, 66, 10, 8], ['Hamburger di pollo', 165, 0, 27, 6], ['Hamburger di tacchino', 150, 0, 26, 4],
  ['Petto di tacchino', 135, 0, 29, 1], ['Carne bianca magra', 150, 0, 26, 4], ['Coniglio magro', 140, 0, 28, 3],
  ['Vitello magro', 160, 0, 30, 4], ['Cavallo magro', 135, 0, 28, 2], ['Fesa di pollo (affettato)', 110, 1, 23, 1.5],
  ['Prosciutto crudo magro', 180, 0.5, 30, 6], ['Filetti di pesce azzurro', 150, 0, 22, 6],
  ['Tonno a filetti', 180, 0, 26, 8], ['Salmone a filetti', 208, 0, 20, 13], ['Salmone al naturale', 170, 0, 24, 7],
  ['Sgombro', 205, 0, 19, 14], ['Pesce spada', 120, 0, 23, 3], ['Calamari', 92, 3, 16, 1.4],
  ['Uova sode', 155, 1.1, 13, 11], ['Yogurt bianco', 61, 4.7, 3.5, 3.3], ['Yogurt magro', 45, 5, 4, 0.5],
  ['Yogurt alla frutta', 85, 13, 3.5, 1.5], ['Milk Pro budino proteico', 66, 5.8, 10, 0.2],
  ['Milk Pro drink proteico', 65, 5, 10, 0.3], ['Formaggi molli', 280, 2, 18, 22],
  ['Formaggi freschi', 200, 3, 16, 14], ['Ricotta magra', 110, 4, 12, 5], ['Fior di latte', 250, 3, 18, 19],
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
  ['Bulgur (crudo)', 342, 76, 12, 1.3], ['Miglo (crudo)', 378, 73, 11, 4], ['Cous cous integrale (crudo)', 360, 70, 13, 2],
  ['Fette biscottate integrali', 390, 68, 12, 6], ['Gallette di mais', 380, 82, 7, 2], ['Gallette proteiche', 360, 55, 22, 5],
  ['Salmone affumicato', 180, 0, 22, 10], ['Trota', 140, 0, 20, 6], ['Branzino', 97, 0, 18, 2],
  ['Spigola', 97, 0, 18, 2], ['Nasello', 90, 0, 17, 1.5], ['Platessa', 90, 0, 17, 1.5],
  ['Sogliola', 90, 0, 18, 1], ['Tonno sott\'olio', 200, 0, 25, 11], ['Mackerel', 205, 0, 19, 14],
  ['Alici', 130, 0, 20, 5], ['Acciughe', 130, 0, 20, 5], ['Seppie', 79, 1, 16, 0.7],
  ['Totani', 92, 3, 16, 1.4], ['Vongole', 86, 3, 14, 1], ['Salsiccia di pollo', 180, 2, 18, 11],
  ['Straccetti di pollo', 165, 0, 31, 3.6], ['Coscia di pollo', 210, 0, 26, 11], ['Ali di pollo', 290, 0, 27, 19],
  ['Filetto di manzo', 180, 0, 28, 7], ['Bistecca di manzo', 220, 0, 26, 12], ['Macinato magro', 170, 0, 24, 8],
  ['Macinato misto', 240, 0, 20, 17], ['Arrosto di tacchino', 135, 0, 29, 1], ['Polpette di manzo', 240, 5, 20, 15],
  ['Polpette di pollo', 190, 6, 22, 8], ['Seitan', 143, 4, 25, 2], ['Tempeh', 193, 9, 19, 11],
  ['Edamame', 122, 9, 11, 5], ['Hummus', 166, 14, 8, 10], ['Fave cotte', 110, 19, 8, 0.4],
  ['Piselli surgelati', 81, 14, 5.4, 0.4], ['Fagiolini', 31, 7, 1.8, 0.2], ['Zucchine grigliate', 20, 3, 1.2, 0.5],
  ['Melanzane grigliate', 35, 6, 1, 1], ['Peperoni grigliati', 35, 6, 1, 0.5], ['Carciofi', 47, 11, 3.3, 0.2],
  ['Finocchi', 31, 7, 1.2, 0.2], ['Sedano', 16, 3, 0.7, 0.2], ['Radicchio', 23, 4, 1.4, 0.2],
  ['Valeriana', 21, 3.6, 2, 0.4], ['Songino', 21, 3.6, 2, 0.4], ['Bietole', 19, 3.7, 1.8, 0.2],
  ['Cavolo nero', 49, 9, 4.3, 0.9], ['Verza', 25, 6, 1.3, 0.1], ['Zucca delica', 40, 9, 1.2, 0.2],
  ['Anguria', 30, 8, 0.6, 0.2], ['Melone', 34, 8, 0.8, 0.2], ['Albicocche', 48, 11, 1.4, 0.4],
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
  ['Cioccolato bianco', 540, 59, 6, 32], ['Gelato alla crema', 210, 24, 4, 11], ['Gelato al cioccolato', 220, 26, 4, 11],
  ['Sorbetto', 130, 32, 0.5, 0.2], ['Tiramisù', 280, 30, 5, 15], ['Cheesecake', 320, 28, 6, 20],
  ['Panna cotta', 220, 22, 4, 13], ['Budino al cioccolato', 120, 20, 3, 3], ['Yogurt greco 2%', 73, 3.8, 10, 2],
  ['Yogurt greco 5%', 97, 3.6, 9, 5], ['Proteine isolate', 370, 4, 85, 2], ['Caseina in polvere', 360, 6, 78, 3],
  ['Gainer', 390, 65, 20, 5], ['Bevanda proteica', 65, 5, 10, 0.3], ['Energy drink', 45, 11, 0, 0],
  ['Tè freddo', 30, 7, 0, 0], ['Acqua di cocco', 19, 4, 0.7, 0.2], ['Smoothie alla frutta', 60, 13, 1, 0.5],
  ['Sale', 0, 0, 0, 0],
].map(([nome, kcal, c, p, g]) => arricchisciAlimento({
  nome, kcal, c, p, g,
  fonte: 'Database Vincenzo',
  ...(ALIMENTI_CREA_MAPPATI[nome] || {}),
  ...(OVERRIDE_VINCENZO.find((o) => o.nome === nome) || {}),
}));


const ALIAS_ALIMENTI = {
  'Formaggi molli': ['galbanino', 'galbani', 'bel paese', 'formaggio molle', 'formaggio cremoso'],
  'Fior di latte': ['formaggio molle', 'mozzarella fior di latte'],
  'Mozzarella': ['mozzarella vaccina', 'formaggio filante'],
  'Formaggio spalmabile light': ['philadelphia', 'philadelphia light', 'formaggio spalmabile', 'crema di formaggio'],
  'Robiola': ['formaggio spalmabile', 'robiola osella'],
  'Stracchino': ['formaggio molle', 'crescenza stracchino'],
  'Budino proteico': ['milk pro', 'muller milk pro', 'müller milk pro', 'protein pudding', 'ehrmann', 'high protein pudding'],
  'Milk Pro budino proteico': ['milk pro', 'muller', 'müller', 'protein pudding'],
  'Milk Pro drink proteico': ['milk pro', 'muller', 'müller', 'protein drink'],
  'High Protein Pudding': ['milk pro', 'protein pudding', 'budino proteico'],
  'High Protein Drink': ['milk pro', 'protein drink', 'bevanda proteica'],
  'Yogurt proteico': ['lindahls', 'arla protein', 'danone protein', 'yogurt high protein', 'skyr proteico'],
  'Skyr': ['yogurt islandese', 'skyr bianco'],
  'Proteine in polvere': ['whey', 'proteine whey', 'siero del latte', 'protein powder'],
  'Proteine isolate': ['whey isolate', 'isolate', 'proteine isolate whey'],
  'Barretta proteica': ['protein bar', 'barretta protein', 'quest bar', 'grenade'],
  'Nutella': ['crema di nocciole', 'ferrero nutella'],
  'Crema di nocciole': ['nutella', 'crema spalmabile al cioccolato'],
  'Biscotti dell\'infanzia': ['plasmon', 'biscotti plasmon', 'biscotti per bambini'],
  'Cereali per colazione': ['kellogg', "kellogg's", 'special k', 'cheerios', 'weetabix', 'fiocchi di cereali'],
  'Corn flakes': ['kellogg', 'fiocchi di mais', 'cereali'],
  'Coca-Cola': ['coca cola', 'coke', 'cola'],
  'Energy drink': ['red bull', 'redbull', 'monster', 'bevanda energetica'],
  'Tè freddo': ['estathe', 'the freddo', 'ice tea'],
  'Petto di pollo': ['pollo', 'petto pollo', 'pollo alla griglia'],
  'Petto di tacchino': ['tacchino', 'fesa di tacchino'],
  'Fesa di tacchino (affettato)': ['tacchino affettato', 'affettato di tacchino', 'fesa tacchino'],
  'Tonno al naturale': ['tonno in scatola', 'tonno scatoletta', 'tonno'],
  'Salmone affumicato': ['salmone norvegese', 'salmone affumicato norvegese'],
  'Hamburger di manzo': ['burger di manzo', 'hamburger', 'burger'],
  'Pasta (cruda)': ['pasta secca', 'penne', 'fusilli', 'rigatoni', 'mezze maniche'],
  'Spaghetti (crudi)': ['spaghetti', 'pasta lunga'],
  'Riso (crudo)': ['riso bianco', 'riso arborio', 'riso carnaroli'],
  'Riso basmati (crudo)': ['basmati', 'riso basmati'],
  'Avena': ['fiocchi di avena', 'porridge', 'oatmeal'],
  'Pane integrale': ['pane nero', 'pane ai cereali integrale'],
  'Tortilla / piadina': ['piadina', 'wrap', 'tortilla', 'piadina romagnola'],
  'Wasa / cracker': ['wasa', 'cracker', 'crackers'],
  'Gallette di riso': ['gallette', 'gallette riso'],
  'Olio EVO': ['olio extravergine', 'olio di oliva', 'olio'],
  'Albume': ['albumi', 'albume d\'uovo', 'chiara d\'uovo'],
  'Uova intere': ['uova', 'uovo', 'uova fresche'],
  'Yogurt greco 0%': ['yogurt greco magro', 'greco 0', 'fage 0'],
  'Fiocchi di latte': ['cottage cheese', 'fiocchi latte'],
  'Prosciutto cotto': ['cotto', 'prosciutto cotto magro'],
  'Prosciutto crudo magro': ['crudo magro', 'prosciutto crudo sgrassato'],
  'Bresaola': ['bresaola della valtellina'],
  'Patate dolci': ['patata americana', 'batata'],
  'Legumi cotti': ['legumi', 'fagioli ceci lenticchie'],
  'Verdure miste': ['verdure', 'ortaggi', 'contorno di verdure'],
  'Insalata': ['insalata verde', 'lattuga insalata'],
  'Frutta secca mista': ['frutta secca', 'mix di frutta secca', 'noci mandorle'],
  'Burro di arachidi': ['peanut butter', 'crema di arachidi'],
  'Cioccolato fondente': ['fondente', 'cioccolato nero'],
  'Pizza margherita': ['pizza', 'margherita'],
  'Patatine fritte': ['patatine', 'french fries', 'patate fritte'],
  'Sugo di pomodoro': ['salsa di pomodoro', 'passata', 'pomodoro pelato'],
  'Pesto': ['pesto alla genovese', 'pesto di basilico'],
  'Maionese light': ['maionese leggera'],
  'Latte proteico': ['milk pro drink', 'latte high protein', 'bevanda proteica al latte'],
  'Gelato proteico': ['protein ice cream', 'gelato high protein'],
};

function normalizzaTesto(testo) {
  return String(testo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function cercaAlimenti(ricerca, alimenti, limite = 8) {
  const query = normalizzaTesto(ricerca);
  if (!query) return [];
  const parole = query.split(' ').filter(Boolean);
  return (alimenti || [])
    .map((alimento) => {
      const nome = normalizzaTesto(alimento.nome);
      const alias = (ALIAS_ALIMENTI[alimento.nome] || []).map((a) => ({ testo: a, norm: normalizzaTesto(a) }));
      let punteggio = 0;
      let motivo = '';
      if (nome === query) punteggio = 100;
      else if (nome.startsWith(query)) punteggio = 94;
      else if (nome.includes(query)) punteggio = 86;
      alias.forEach((a) => {
        let punti = 0;
        if (a.norm === query) punti = 92;
        else if (a.norm.startsWith(query) || query.startsWith(a.norm)) punti = 84;
        else if (a.norm.includes(query) || query.includes(a.norm)) punti = 80;
        if (punti > punteggio) {
          punteggio = punti;
          motivo = nome.includes(query) ? '' : `come ${a.testo.charAt(0).toUpperCase()}${a.testo.slice(1)}`;
        }
      });
      if (!punteggio && parole.length > 1) {
        const testi = [nome, ...alias.map((a) => a.norm)];
        const trovate = parole.filter((parola) => testi.some((t) => t.includes(parola))).length;
        if (trovate === parole.length) punteggio = 72;
        else if (trovate > 0) punteggio = 45 + trovate * 8;
      }
      if (!punteggio && query.length >= 4) {
        const testi = [nome, ...alias.map((a) => a.norm)];
        if (testi.some((t) => t.split(' ').some((parola) => parola.startsWith(query.slice(0, 4))))) punteggio = 40;
      }
      return { alimento, punteggio, motivo };
    })
    .filter((r) => r.punteggio > 0)
    .sort((a, b) => b.punteggio - a.punteggio || a.alimento.nome.localeCompare(b.alimento.nome, 'it'))
    .slice(0, limite);
}

const PASTI = ['Colazione', 'Spuntino', 'Pranzo', 'Cena'];

// Risolve le quantità (in etti) minimizzando lo scarto dai target C/P/G
// con discesa a coordinate: semplice e stabile per pochi alimenti.
function genera(alimenti, target) {
  const n = alimenti.length;
  if (!n) return [];
  let x = alimenti.map(() => 1);
  const errore = (v) => {
    let c = 0, p = 0, g = 0;
    alimenti.forEach((a, i) => { c += a.c * v[i]; p += a.p * v[i]; g += a.g * v[i]; });
    return ((c - target.c) / 10) ** 2 + ((p - target.p) / 10) ** 2 + ((g - target.g) / 5) ** 2;
  };
  let passo = 1;
  for (let iter = 0; iter < 4000 && passo > 0.001; iter++) {
    let migliorato = false;
    for (let i = 0; i < n; i++) {
      for (const d of [passo, -passo]) {
        const prova = [...x];
        prova[i] = Math.max(0, Math.min(6, prova[i] + d));
        if (errore(prova) < errore(x) - 1e-9) { x = prova; migliorato = true; }
      }
    }
    if (!migliorato) passo /= 2;
  }
  return alimenti.map((a, i) => ({ ...a, grammi: Math.round(x[i] * 100 / 5) * 5 })).filter((a) => a.grammi > 0);
}


// Parametri ed equilibri di porzione per categoria (regole di
// Vincenzo + alimentazioni di professionisti del settore).
// idealeMin/idealeMax = porzione equilibrata; min/max = limiti
// estremi, superati solo se i macro lo richiedono davvero.
function limitiAlimento(a) {
  const nome = a.nome.toLowerCase();
  const regola = (categoria, min, idealeMin, idealeMax, max) => ({ categoria, min, idealeMin, idealeMax, max, preferito: Math.round((idealeMin + idealeMax) / 2) });
  if (/yogurt greco|skyr|yogurt proteico|milk pro|high protein/.test(nome)) return regola('yogurtGreco', 80, 150, 300, 400);
  if (/yogurt/.test(nome)) return regola('yogurt', 60, 120, 150, 250);
  if (/proteine in polvere|proteine isolate|whey|caseine/.test(nome)) return regola('proteinePolvere', 15, 25, 40, 60);
  if (/uova|uovo/.test(nome)) return regola('uova', 40, 50, 105, 180); // limite 105g, oltre solo eccezionale
  if (/albume/.test(nome)) return regola('albumi', 80, 150, 300, 400);
  if (/noci|mandorle|nocciole|anacardi|arachidi|pistacchi|frutta secca|semi di/.test(nome)) return regola('fruttaSecca', 5, 10, 25, 40);
  if (/burro di|crema di arachidi|tahina|nutella|crema proteica|crema spalmabile/.test(nome)) return regola('creme', 5, 10, 30, 50);
  if (/olio/.test(nome)) return regola('olio', 3, 5, 15, 60);
  if (/avocado/.test(nome)) return regola('avocado', 30, 50, 100, 150);
  if (/miele|marmellata|sciroppo|zucchero/.test(nome)) return regola('dolcificanti', 5, 10, 30, 50);
  if (/budino|gelato proteico|barretta|biscotti proteici|pancake proteici/.test(nome)) return regola('dolciProteici', 50, 100, 200, 300);
  if (/fiocchi di latte|ricotta|cottage/.test(nome)) return regola('fiocchiRicotta', 60, 100, 200, 300);
  if (/formagg|mozzarella|parmigiano|grana|pecorino|gorgonzola|taleggio|fontina|burrata|stracciatella|scamorza|provola|caciocavallo|fior di latte|spalmabile/.test(nome)) return regola('formaggi', 20, 30, 60, 100);
  if (/latte/.test(nome)) return regola('latte', 100, 200, 300, 500);
  if (/tonno|sardine|sgombro/.test(nome)) return regola('tonno', 50, 80, 160, 250);
  if (/prosciutto|bresaola|fesa|speck|salame|mortadella|pancetta|salsiccia|wurstel/.test(nome)) return regola('salumi', 30, 50, 100, 180);
  if (/legumi|ceci|fagioli|lenticchie|piselli|soia|tofu|tempeh/.test(nome)) return regola('legumi', 80, 150, 250, 400);
  if (/patate|gnocchi/.test(nome)) return regola('patate', 100, 200, 400, 600);
  if (/pane|piadina|tortilla|focaccia|grissini|cracker|wasa|fette biscottate|gallette/.test(nome)) return regola('pane', 30, 60, 120, 200);
  if (/riso|pasta|spaghetti|avena|cous|quinoa|farro|orzo|polenta|cereali|muesli|crema di riso|farina/.test(nome)) return regola('carboBase', 25, 40, 120, 220);
  if (/pollo|tacchino|manzo magro|manzo|vitello|coniglio|cavallo|merluzzo|orata|pesce azzurro|sardine|sgombro|carne bianca magra|carne magra/.test(nome)) return regola('proteinaNobile', 70, 120, 260, 400);
  if (/maiale|agnello|salmone|gamberi|polpo|calamari|cozze|pesce|hamburger|cotoletta|nuggets|carne/.test(nome)) return regola('proteina', 70, 120, 200, 320);
  if (/verdure|broccoli|spinaci|insalata|lattuga|pomodor|carote|cavolfiore|zucchine|melanzane|peperoni|cetriolo|cipolla|funghi|asparagi|rucola|zucca|barbabietola|sugo/.test(nome)) return regola('verdure', 60, 200, 250, 450);
  if (/banana|mela|pera|arancia|ananas|fragole|mirtilli|kiwi|pesca|uva|fichi|frutta|datteri|mais/.test(nome)) return regola('frutta', 60, 150, 200, 350);
  if (/cioccolato/.test(nome)) return regola('cioccolato', 5, 10, 25, 45);
  if (/maionese|pesto|salsa|ketchup|senape|burro|olive/.test(nome)) return regola('condimenti', 5, 10, 30, 80);
  // Alimenti creati dal cliente: categoria dedotta dai macro.
  if (a.p >= 18 && a.c <= 6) return regola('proteina', 70, 120, 220, 350);
  if (a.c >= 40 && a.kcal >= 250) return regola('carboBase', 25, 40, 120, 220);
  if (a.g >= 35) return regola('fruttaSecca', 5, 10, 25, 40);
  if (a.kcal <= 70) return regola('verdure', 60, 150, 250, 450);
  return regola('altro', 20, 50, 150, 500);
}

// Ottimizza tutta la giornata insieme: prima i macro target, poi
// l'equilibrio tra pasti. Tutti gli alimenti scelti restano presenti.
function generaGiornata(perPasto, target) {
  const quote = { Colazione: 0.25, Spuntino: 0.10, Pranzo: 0.325, Cena: 0.325 };
  const voci = PASTI.flatMap((pasto) => (perPasto[pasto] || []).map((a) => ({ ...a, pasto, limiti: limitiAlimento(a), fissato: a.fissato ? Math.max(1, a.grammiFissati || a.grammi || 1) : null })));
  if (!voci.length) return [];
  const pastiPresenti = PASTI.filter((pasto) => voci.some((v) => v.pasto === pasto));
  const sommaQuote = pastiPresenti.reduce((t, pasto) => t + quote[pasto], 0) || 1;

  const obiettivo = (grammi) => {
    const totali = { kcal: 0, c: 0, p: 0, g: 0 };
    const kcalPasto = {};
    voci.forEach((v, i) => {
      totali.kcal += v.kcal * grammi[i] / 100;
      totali.c += v.c * grammi[i] / 100;
      totali.p += v.p * grammi[i] / 100;
      totali.g += v.g * grammi[i] / 100;
      kcalPasto[v.pasto] = (kcalPasto[v.pasto] || 0) + v.kcal * grammi[i] / 100;
    });
    let errore = ((totali.c - target.c) / 2) ** 2
      + ((totali.p - target.p) / 2) ** 2
      + ((totali.g - target.g) / 1.5) ** 2
      + ((totali.kcal - target.kcal) / 20) ** 2;
    pastiPresenti.forEach((pasto) => {
      const quota = quote[pasto] / sommaQuote;
      errore += 0.12 * ((kcalPasto[pasto] - target.kcal * quota) / 150) ** 2;
    });
    voci.forEach((v, i) => {
      if (v.fissato) return;
      // Porzione equilibrata: fuori dall'intervallo ideale costa,
      // ma i macro restano prima e possono rompere la regola.
      // Leve principali: carbo complessi, proteine nobili e olio si
      // muovono di più; frutta/verdura restano nelle quote indicate,
      // formaggi/saturi/zuccheri non salgono mai troppo.
      const leve = ['carboBase', 'patate', 'pane', 'legumi', 'proteinaNobile', 'olio'];
      const protette = ['frutta', 'verdure', 'formaggi', 'salumi', 'dolcificanti', 'creme', 'cioccolato', 'fruttaSecca', 'uova'];
      const fattoreSopra = leve.includes(v.limiti.categoria) ? 1.2 : protette.includes(v.limiti.categoria) ? 10 : 5;
      if (grammi[i] < v.limiti.idealeMin) errore += (v.limiti.categoria === 'proteinaNobile' ? 6 : 3) * ((v.limiti.idealeMin - grammi[i]) / 30) ** 2;
      if (grammi[i] > v.limiti.idealeMax) errore += fattoreSopra * ((grammi[i] - v.limiti.idealeMax) / 30) ** 2;
    });
    // Stessa categoria in pasti diversi (olio, carbo, proteine,
    // verdure...): porzioni il più possibile eque tra i pasti.
    const categorieEque = ['olio', 'carboBase', 'proteina', 'proteinaNobile', 'verdure', 'frutta', 'patate', 'pane'];
    categorieEque.forEach((categoria) => {
      const indici = voci.map((v, i) => (v.limiti.categoria === categoria && !v.fissato ? i : -1)).filter((i) => i >= 0);
      for (let x = 0; x < indici.length; x++) {
        for (let y = x + 1; y < indici.length; y++) {
          if (voci[indici[x]].pasto !== voci[indici[y]].pasto) {
            errore += 4 * ((grammi[indici[x]] - grammi[indici[y]]) / 25) ** 2;
          }
        }
      }
    });
    return errore;
  };

  const ottimizza = (inizio, passoIniziale, passoMinimo) => {
    let x = inizio.map((g, i) => voci[i].fissato || Math.max(voci[i].limiti.min, Math.min(voci[i].limiti.max, g)));
    let passo = passoIniziale;
    while (passo >= passoMinimo) {
      let migliorato = false;
      for (let i = 0; i < voci.length; i++) {
        if (voci[i].fissato) continue;
        for (const d of [passo, -passo]) {
          const prova = [...x];
          prova[i] = Math.max(voci[i].limiti.min, Math.min(voci[i].limiti.max, prova[i] + d));
          if (obiettivo(prova) < obiettivo(x) - 1e-9) { x = prova; migliorato = true; }
        }
      }
      if (!migliorato) passo /= 2;
    }
    return x;
  };

  // Partenza dalla vecchia distribuzione per pasto, più altre partenze:
  // vince sempre quella con scarto minore dai macro.
  const partenzaPasti = voci.map((v) => {
    const quota = quote[v.pasto] / sommaQuote;
    const generati = genera(perPasto[v.pasto], { c: target.c * quota, p: target.p * quota, g: target.g * quota });
    const trovato = generati.find((g) => g.nome === v.nome);
    return v.fissato || (trovato ? trovato.grammi : v.limiti.preferito);
  });
  const partenze = [
    partenzaPasti,
    voci.map(() => 100),
    voci.map((v) => v.limiti.preferito * 2),
    voci.map((v) => v.limiti.min),
  ];
  let migliore = null;
  partenze.forEach((partenza) => {
    const x = ottimizza(partenza, 80, 1);
    if (!migliore || obiettivo(x) < obiettivo(migliore)) migliore = x;
  });

  // Arrotonda a 5g e rifinisci: nessun alimento sparisce.
  let grammi = migliore.map((g, i) => voci[i].fissato || Math.max(voci[i].limiti.min, Math.round(g / 5) * 5));
  grammi = ottimizza(grammi, 20, 5).map((g, i) => voci[i].fissato || Math.max(voci[i].limiti.min, Math.round(g / 5) * 5));
  return voci.map((v, i) => {
    const { limiti, fissato, grammiFissati, ...alimento } = v;
    return { ...alimento, grammi: grammi[i], fissato: Boolean(fissato) };
  });
}

export default function GeneratoreAlimentare({ dati, onSalva, onElimina, onAlimentiPersonalizzati }) {
  const [salvateAperte, setSalvateAperte] = useState(false);
  const [giornataDaEliminare, setGiornataDaEliminare] = useState(null);
  const risultatoRef = useRef(null);
  const righe = useMemo(() => (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi), [dati]);
  const [rigaIdx, setRigaIdx] = useState(0);
  const [scelti, setScelti] = useState({ Colazione: [], Spuntino: [], Pranzo: [], Cena: [] });
  const [risultato, setRisultato] = useState(null);
  const [personalizzato, setPersonalizzato] = useState({ nome: '', c: '', p: '', g: '' });
  const extra = dati.alimentiPersonalizzati || [];
  const [ricerca, setRicerca] = useState({});
  const [codiceAperto, setCodiceAperto] = useState({});
  const [temporanei, setTemporanei] = useState([]);

  // I dati inseriti nel Generatore restano sempre: né il refresh
  // (pull-to-refresh compreso) né il tasto Indietro li cancellano.
  // Lo stato in corso (giornata ON/OFF/Unico, alimenti scelti, grammi
  // fissati nel risultato, alimenti temporanei) è salvato in locale
  // sul dispositivo, separato per scheda, e ricaricato all'apertura.
  const [statoCaricato, setStatoCaricato] = useState(false);
  useEffect(() => {
    try {
      const salvato = JSON.parse(window.localStorage.getItem(`generatore-stato:${window.location.pathname}`) || 'null');
      if (salvato && typeof salvato === 'object') {
        if (Number.isInteger(salvato.rigaIdx) && salvato.rigaIdx >= 0) setRigaIdx(salvato.rigaIdx);
        if (salvato.scelti && PASTI.every((pasto) => Array.isArray(salvato.scelti[pasto]))) {
          setScelti(Object.fromEntries(PASTI.map((pasto) => [pasto, salvato.scelti[pasto].filter((n) => typeof n === 'string')])));
        }
        if (salvato.risultato && Array.isArray(salvato.risultato.generati) && salvato.risultato.totali) setRisultato(salvato.risultato);
        if (Array.isArray(salvato.temporanei)) setTemporanei(salvato.temporanei.filter((a) => a && a.nome));
        if (salvato.personalizzato && typeof salvato.personalizzato === 'object') setPersonalizzato({ nome: '', c: '', p: '', g: '', ...salvato.personalizzato });
        if (typeof salvato.salvateAperte === 'boolean') setSalvateAperte(salvato.salvateAperte);
      }
    } catch { /* stato locale illeggibile: si riparte dai valori iniziali */ }
    setStatoCaricato(true);
  }, []);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.localStorage.setItem(
        `generatore-stato:${window.location.pathname}`,
        JSON.stringify({ rigaIdx, scelti, risultato, temporanei, personalizzato, salvateAperte }),
      );
    } catch { /* spazio locale pieno o non disponibile: i dati restano in pagina */ }
  }, [statoCaricato, rigaIdx, scelti, risultato, temporanei, personalizzato, salvateAperte]);

  const riga = righe[Math.min(rigaIdx, Math.max(0, righe.length - 1))] || {};
  const target = {
    c: parseFloat(riga.carboidrati) || 0,
    p: parseFloat(riga.proteine) || 0,
    g: parseFloat(riga.grassi) || 0,
  };
  target.kcal = kcalDaMacro(target.p, target.c, target.g) || parseFloat(riga.target) || 0;

  const tutti = [...new Map([...ALIMENTI, ...extra.map(arricchisciAlimento), ...temporanei.map(arricchisciAlimento)].map((a) => [a.nome.toLowerCase(), a])).values()];
  // Tasto Reset in alto a destra (accanto a nome/data): cancella i dati
  // presenti nella pagina del Generatore, tranne le giornate salvate
  // (dati.giornateAlimentari) e gli alimenti personalizzati nella scheda.
  useEffect(() => {
    const resetta = () => {
      setRigaIdx(0);
      setScelti({ Colazione: [], Spuntino: [], Pranzo: [], Cena: [] });
      setRisultato(null);
      setRicerca({});
      setCodiceAperto({});
      setTemporanei([]);
      setPersonalizzato({ nome: '', c: '', p: '', g: '' });
      setGiornataDaEliminare(null);
      try { window.localStorage.removeItem(`generatore-stato:${window.location.pathname}`); } catch { /* lo stato azzerato viene comunque risalvato dall'effetto sopra */ }
    };
    window.addEventListener('generatore-reset', resetta);
    return () => window.removeEventListener('generatore-reset', resetta);
  }, []);

  const aggiungi = (pasto, nome) => {
    if (!nome || scelti[pasto].includes(nome)) return;
    setScelti({ ...scelti, [pasto]: [...scelti[pasto], nome] });
  };
  const rimuovi = (pasto, nome) => setScelti({ ...scelti, [pasto]: scelti[pasto].filter((n) => n !== nome) });

  // Swipe-elimina su un alimento della giornata generata: esce sia
  // dalla selezione sia dal risultato, totali ricalcolati sugli altri.
  const rimuoviGenerato = (pasto, nome) => {
    rimuovi(pasto, nome);
    if (!risultato) return;
    const generati = risultato.generati.filter((a) => !(a.pasto === pasto && a.nome === nome));
    if (!generati.length) { setRisultato(null); return; }
    const totali = generati.reduce((t, a) => ({
      kcal: t.kcal + a.kcal * a.grammi / 100,
      c: t.c + a.c * a.grammi / 100,
      p: t.p + a.p * a.grammi / 100,
      g: t.g + a.g * a.grammi / 100,
    }), { kcal: 0, c: 0, p: 0, g: 0 });
    setRisultato({ generati, totali });
  };

  const calcola = () => {
    const perPasto = {};
    PASTI.forEach((pasto) => {
      const alimenti = scelti[pasto].map((nome) => tutti.find((a) => a.nome === nome)).filter(Boolean);
      perPasto[pasto] = alimenti;
    });
    // Priorità ai macro indicati su tutta la giornata; equilibrio tra
    // pasti secondario. Tutti gli alimenti scelti restano nel risultato.
    const generati = generaGiornata(perPasto, target);
    const totali = generati.reduce((t, a) => ({
      kcal: t.kcal + a.kcal * a.grammi / 100,
      c: t.c + a.c * a.grammi / 100,
      p: t.p + a.p * a.grammi / 100,
      g: t.g + a.g * a.grammi / 100,
    }), { kcal: 0, c: 0, p: 0, g: 0 });
    setRisultato({ generati, totali });
    setTimeout(() => { if (risultatoRef.current) risultatoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  };

  // Modifica grammi nel risultato: l'alimento diventa fissato e il
  // generatore riaggiusta solo gli altri non fissati sui macro target.
  const modificaGrammiGenerati = (pasto, nome, valore) => {
    if (!risultato) return;
    const grammi = parseFloat(String(valore).replace(',', '.'));
    if (!grammi || grammi <= 0) return;
    const aggiornati = risultato.generati.map((a) => (a.pasto === pasto && a.nome === nome ? { ...a, grammi, fissato: true, grammiFissati: grammi } : a));
    const perPasto = {};
    PASTI.forEach((p) => { perPasto[p] = aggiornati.filter((a) => a.pasto === p); });
    const generati = generaGiornata(perPasto, target);
    const totali = generati.reduce((t, a) => ({
      kcal: t.kcal + a.kcal * a.grammi / 100,
      c: t.c + a.c * a.grammi / 100,
      p: t.p + a.p * a.grammi / 100,
      g: t.g + a.g * a.grammi / 100,
    }), { kcal: 0, c: 0, p: 0, g: 0 });
    setRisultato({ generati, totali });
  };

  const titolo = { margin: 0, background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 8 };
  const select = { fontSize: 16, padding: '6px 8px', maxWidth: '100%', background: '#fff' };

  if (!righe.length) return <p className="etichetta">Nessuna riga macro nella scheda: chiedi al coach di inserirla.</p>;

  return (
    <div>
      <div style={riquadro}>
        <h2 style={titolo}>GENERATORE ALIMENTARE</h2>
        <div style={corpo}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>MACRO DA GENERARE</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {righe.map((r, i) => (
              <button key={i} type="button" onClick={() => setRigaIdx(i)} style={{ textAlign: 'left', background: '#fff', border: i === rigaIdx ? '6px solid #4d0000' : '1px solid #ccc', borderRadius: 6, padding: '6px 9px', fontSize: 13, cursor: 'pointer', color: '#000' }}>
                <strong style={{ color: '#4d0000' }}>{r.nome || 'Riga'}</strong>{'  '}<strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{'  '}<strong>C</strong>{r.carboidrati || '—'}{'  '}<strong>P</strong>{r.proteine || '—'}{'  '}<strong>G</strong>{r.grassi || '—'}
              </button>
            ))}
          </div>
          <div style={{ fontWeight: 700, fontSize: 13, margin: '14px 0 6px' }}>SELEZIONE ALIMENTI</div>
          {PASTI.map((pasto) => (
            <div key={pasto} style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 14, color: '#4d0000', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 6, padding: '4px 8px', marginBottom: 4 }}>{pasto}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '4px 0' }}>
                {scelti[pasto].map((nome) => (
                  <SwipeElimina
                    key={nome}
                    etichetta={nome}
                    raggio={12}
                    onElimina={() => rimuovi(pasto, nome)}
                    stilePrimoPiano={{ background: 'transparent', border: '1px solid #b4b4b4', borderRadius: 12, padding: '2px 8px', fontSize: 12, lineHeight: 1.15, color: '#000', fontWeight: 600, boxSizing: 'border-box' }}
                  >
                    {nome} {(() => { const a = tutti.find((x) => x.nome === nome); return a ? <span style={{ fontSize: 9, color: '#333', fontWeight: 400 }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span> : null; })()} <button type="button" onClick={() => rimuovi(pasto, nome)} aria-label={`Rimuovi ${nome}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#000', fontWeight: 800, padding: 0 }}>×</button>
                  </SwipeElimina>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <select value="" onChange={(e) => aggiungi(pasto, e.target.value)} style={{ fontSize: 16, padding: '2px 4px', width: 40, flex: '0 0 40px', height: 40, fontWeight: 800, textAlign: 'center', background: '#fff', color: '#000' }} aria-label={`Aggiungi alimento ${pasto}`}>
                  <option value="">+</option>
                  {[...tutti].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>)}
                </select>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <input placeholder="Cerca alimento…" value={ricerca[pasto] || ''} onFocus={selezionaGrammatura} onClick={selezionaGrammatura} onChange={(e) => setRicerca({ ...ricerca, [pasto]: e.target.value })} style={{ fontSize: 16, padding: '2px 42px 2px 8px', width: '100%', minWidth: 0, boxSizing: 'border-box', background: '#fff', color: '#000', fontWeight: 700 }} aria-label={`Cerca alimento ${pasto}`} />
                  <IconaCodiceABarre label={`Codice a barre ${pasto}`} onClick={() => setCodiceAperto(codiceAperto[pasto] ? {} : { [pasto]: true })} />
                </div>
              </div>
              <CodiceABarre aperto={!!codiceAperto[pasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [pasto]: v })} onUsa={(alimento, salva) => {
                if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...extra.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                aggiungi(pasto, alimento.nome);
              }} />
              {(ricerca[pasto] || '').trim() && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                  {cercaAlimenti(ricerca[pasto], tutti, 8).map(({ alimento: a, motivo }) => (
                    <button key={a.nome} type="button" onClick={() => { aggiungi(pasto, a.nome); setRicerca({ ...ricerca, [pasto]: '' }); }} style={{ textAlign: 'left', background: '#fff', border: '1px solid #ddd', borderRadius: 6, padding: '7px 9px', fontSize: 13, cursor: 'pointer', color: '#000' }}><strong>{a.nome}</strong>{motivo && <span style={{ display: 'block', fontSize: 10, color: '#333' }}>{motivo}</span>} <span style={{ fontSize: 9, color: '#333' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span></button>
                  ))}
                  <CercaSulWeb ricerca={ricerca[pasto]} onUsa={(alimento, salva) => {
                    if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...extra.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                    else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                    aggiungi(pasto, alimento.nome);
                    setRicerca({ ...ricerca, [pasto]: '' });
                  }} />
                </div>
              )}
            </div>
          ))}
          <div style={{ fontSize: 12, color: '#666', marginTop: 8 }}>Alimento non in lista? Aggiungilo con i valori per 100g:</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
            <input placeholder="Nome" value={personalizzato.nome} onChange={(e) => setPersonalizzato({ ...personalizzato, nome: e.target.value })} style={{ fontSize: 16, padding: '2px 6px', flex: 1, minWidth: 0, background: '#fff', color: '#000' }} />
            {['c', 'p', 'g'].map((k) => (
              <input key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={personalizzato[k]} onChange={(e) => setPersonalizzato({ ...personalizzato, [k]: e.target.value })} style={{ fontSize: 16, padding: '2px 4px', width: 44, background: '#fff', color: '#000' }} />
            ))}
            <button type="button" aria-label="Aggiungi alimento" style={{ background: '#4d0000', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 12px', fontWeight: 800, cursor: 'pointer' }} onClick={() => {
              const c = parseFloat(String(personalizzato.c).replace(',', '.')) || 0, p = parseFloat(String(personalizzato.p).replace(',', '.')) || 0, g = parseFloat(String(personalizzato.g).replace(',', '.')) || 0;
              if (!personalizzato.nome.trim()) return;
              const nome = personalizzato.nome.trim();
              if (onAlimentiPersonalizzati) onAlimentiPersonalizzati([...extra.filter((a) => a.nome.toLowerCase() !== nome.toLowerCase()), arricchisciAlimento({ nome, kcal: Math.round(c * 4 + p * 4 + g * 9), c, p, g })]);
              setPersonalizzato({ nome: '', c: '', p: '', g: '' });
            }}>✓</button>
          </div>
          <button type="button" className="btn" onClick={calcola} style={{ marginTop: 14, width: '100%' }}>Genera giornata</button>
        </div>
      </div>
      {risultato && (
        <div ref={risultatoRef} style={riquadro}>
          <h2 style={titolo}>GIORNATA GENERATA — {riga.nome || 'Riga macro'}</h2>
          <div style={corpo}>
            {PASTI.map((pasto) => {
              const items = risultato.generati.filter((a) => a.pasto === pasto);
              if (!items.length) return null;
              return (
                <div key={pasto} style={{ marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#4d0000', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 6, padding: '4px 8px', marginBottom: 4 }}>{pasto}</div>
                  {items.map((a, i) => (
                    <SwipeElimina
                      key={`${a.nome}-${a.grammi}-${a.fissato ? 'fissato' : 'libero'}`}
                      etichetta={a.nome}
                      onElimina={() => rimuoviGenerato(pasto, a.nome)}
                      stileContenitore={{ marginBottom: 3 }}
                      stilePrimoPiano={{ fontSize: 13, lineHeight: 1.15, display: 'flex', alignItems: 'center', gap: 6, padding: '1px 4px', background: 'transparent', borderRadius: 6 }}
                    >
                      <span style={{ flex: 1, minWidth: 0 }}>{a.nome}{a.fissato && <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: '#666' }}>modificato · fissato</span>}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={a.grammi}
                        aria-label={`Grammi ${a.nome}`}
                        onFocus={selezionaGrammatura}
                        onClick={selezionaGrammatura}
                        onBlur={(e) => modificaGrammiGenerati(pasto, a.nome, e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        style={{ width: 44, height: 16, lineHeight: 1, fontSize: 11, padding: '0 3px', textAlign: 'right', background: 'transparent', color: '#000', border: a.fissato ? '2px solid #b4b4b4' : '1px solid #aaa', borderRadius: 3, boxSizing: 'border-box', fontWeight: 800 }}
                      />
                      <span style={{ fontSize: 11 }}>g</span>
                    </SwipeElimina>
                  ))}
                </div>
              );
            })}
            <div style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 6, padding: 9, marginTop: 10, fontSize: 13, color: '#000' }}>
              <span style={{ color: '#000' }}><strong>Totali:</strong> <strong>K</strong>{Math.round(risultato.totali.kcal)}{'  '}<strong>C</strong>{Math.round(risultato.totali.c)}{'  '}<strong>P</strong>{Math.round(risultato.totali.p)}{'  '}<strong>G</strong>{Math.round(risultato.totali.g)}</span><br />
              Target: K{target.kcal}  C{target.c}  P{target.p}  G{target.g} · scarto {Math.round(risultato.totali.kcal - target.kcal)} kcal
              {Math.abs(risultato.totali.kcal - target.kcal) > 80 && <div style={{ marginTop: 6 }}>Con questi alimenti i macro non tornano del tutto: prova ad aggiungere una fonte di {risultato.totali.c < target.c ? 'carboidrati' : risultato.totali.p < target.p ? 'proteine' : 'grassi'} o a cambiare qualche alimento, poi rigenera.</div>}
            </div>
            {onSalva && <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => onSalva({
              riga: riga.nome || '', target,
              pasti: PASTI.map((pasto) => ({ pasto, alimenti: risultato.generati.filter((a) => a.pasto === pasto).map((a) => ({ nome: a.nome, grammi: a.grammi })) })).filter((x) => x.alimenti.length),
              totali: { kcal: Math.round(risultato.totali.kcal), c: Math.round(risultato.totali.c), p: Math.round(risultato.totali.p), g: Math.round(risultato.totali.g) },
            })}>Salva giornata</button>}
          </div>
        </div>
      )}
      {(dati.giornateAlimentari || []).length > 0 && (
        <div style={riquadro}>
          <button type="button" onClick={() => setSalvateAperte(!salvateAperte)} style={{ ...titolo, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}>{salvateAperte ? '▾' : '▸'} GIORNATE SALVATE ({(dati.giornateAlimentari || []).length})</button>
          <Tendina aperto={salvateAperte}>
            <div style={corpo}>
              {(dati.giornateAlimentari || []).map((giornata, i) => (
                <div key={i} style={{ marginBottom: 8, fontSize: 12.5 }}>
                  <strong style={{ color: '#4d0000' }}>{giornata.riga || 'Giornata'}</strong> — <strong>K</strong>{giornata.totali?.kcal} <strong>C</strong>{giornata.totali?.c}{'  '}<strong>P</strong>{giornata.totali?.p}{'  '}<strong>G</strong>{giornata.totali?.g}
                  {onElimina && <button type="button" onClick={() => setGiornataDaEliminare(i)} aria-label="Elimina giornata" style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', marginLeft: 6, padding: 0 }}>×</button>}
                  {(giornata.pasti || []).map((x, j) => <div key={j}>{x.pasto}: {(x.alimenti || []).map((a) => `${a.nome} ${a.grammi}g`).join(' · ')}</div>)}
                </div>
              ))}
            </div>
          </Tendina>
        </div>
      )}
      {giornataDaEliminare !== null && (
        <div role="dialog" aria-modal="true" aria-label="Conferma eliminazione giornata" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ width: '100%', maxWidth: 420, background: '#fff', border: '2px solid #4d0000', borderRadius: 14, padding: 20, boxSizing: 'border-box', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#000', marginBottom: 18 }}>Eliminare la giornata?</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setGiornataDaEliminare(null)} style={{ flex: 1, background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
              <button type="button" onClick={() => { const indice = giornataDaEliminare; setGiornataDaEliminare(null); if (onElimina) onElimina(indice); }} style={{ flex: 1, background: '#4d0000', color: '#fff', border: '2px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Elimina</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
