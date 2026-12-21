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
import TestoScorrevole from './TestoScorrevole';
import ConfermaCentrale from './ConfermaCentrale';
import { cercaAlimenti } from '../lib/ricerca-alimenti';
import { PASTI, limitiAlimento, generaGiornata, eliminaAlimentoGenerato } from '../lib/generatore-giornata';

export { cercaAlimenti };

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
  ['Petto di tacchino', 135, 0, 29, 1], ['Carne bianca magra', 116, 0, 20, 4], ['Coniglio magro', 140, 0, 28, 3],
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


export default function GeneratoreAlimentare({ dati, onSalva, onSalvaDiario, onElimina, onRinomina, onAlimentiPersonalizzati }) {
  const [dataDiario, setDataDiario] = useState('');
  const [confermaDiario, setConfermaDiario] = useState(null);
  const [calendarioDiario, setCalendarioDiario] = useState(null);
  const [giornataDiario, setGiornataDiario] = useState(null);
  const [salvateAperte, setSalvateAperte] = useState(false);
  const [giornataDaEliminare, setGiornataDaEliminare] = useState(null);
  const [giornataDaRinominare, setGiornataDaRinominare] = useState(null);
  const [nuovoNomeGiornata, setNuovoNomeGiornata] = useState('');
  const [giornataDaModificare, setGiornataDaModificare] = useState(null);
  const risultatoRef = useRef(null);
  const righe = useMemo(() => (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi), [dati]);
  const [rigaIdx, setRigaIdx] = useState(0);
  const [scelti, setScelti] = useState({ Colazione: [], Spuntino: [], Pranzo: [], Cena: [] });
  const [risultato, setRisultato] = useState(null);
  const giornataGenerata = () => ({
    riga: righe[rigaIdx]?.nome || '', target: null,
    pasti: PASTI.map((pasto) => ({ pasto, alimenti: (risultato?.generati || []).filter((a) => a.pasto === pasto).map((a) => ({ nome: a.nome, grammi: a.grammi })) })).filter((x) => x.alimenti.length),
    totali: risultato ? { kcal: risultato.totali.kcal, c: risultato.totali.c, p: risultato.totali.p, g: risultato.totali.g } : null,
  });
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
      }
    } catch { /* stato locale illeggibile: si riparte dai valori iniziali */ }
    setStatoCaricato(true);
  }, []);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.localStorage.setItem(
        `generatore-stato:${window.location.pathname}`,
        JSON.stringify({ rigaIdx, scelti, risultato, temporanei, personalizzato }),
      );
    } catch { /* spazio locale pieno o non disponibile: i dati restano in pagina */ }
  }, [statoCaricato, rigaIdx, scelti, risultato, temporanei, personalizzato]);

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

  // Preciso senza virgola: totali e scarto sempre interi.
  const formattaPreciso = (valore) => {
    const numero = Number(valore);
    if (!Number.isFinite(numero)) return String(valore ?? '');
    return String(Math.round(numero));
  };

  const formattaScartoPreciso = (valore) => {
    const numero = Math.round(Number(valore));
    if (!Number.isFinite(numero)) return String(valore ?? '');
    return numero > 0 ? `+${numero}` : String(numero);
  };

  // Grammatura generata intera; un fissato inserito con decimali
  // resta mostrato esattamente come inserito.
  const formattaGrammi = (grammi) => {
    const numero = Number(grammi);
    if (!Number.isFinite(numero)) return String(grammi ?? '');
    return Number.isInteger(numero) ? String(numero) : String(numero).replace('.', ',');
  };

  const calcolaTotali = (generati) => generati.reduce((t, a) => ({
    kcal: t.kcal + a.kcal * a.grammi / 100,
    c: t.c + a.c * a.grammi / 100,
    p: t.p + a.p * a.grammi / 100,
    g: t.g + a.g * a.grammi / 100,
  }), { kcal: 0, c: 0, p: 0, g: 0 });

  // Aggiunta alimento dalla selezione sopra: se sotto c'è già la
  // giornata generata, il nuovo alimento entra subito nel contesto
  // di quel pasto e gli altri si riaggiustano sui macro target;
  // gli alimenti fissati restano fissati con le loro grammature.
  const aggiungi = (pasto, nome, alimentoNuovo) => {
    if (!nome) return;
    if (!scelti[pasto].includes(nome)) {
      setScelti({ ...scelti, [pasto]: [...scelti[pasto], nome] });
    }
    if (!risultato || risultato.generati.some((a) => a.pasto === pasto && a.nome === nome)) return;
    const alimento = alimentoNuovo ? arricchisciAlimento(alimentoNuovo) : tutti.find((a) => a.nome === nome);
    if (!alimento) return;
    const aggiornati = [...risultato.generati, { ...alimento, pasto, grammi: limitiAlimento(alimento).preferito, fissato: false }];
    const perPasto = {};
    PASTI.forEach((p) => { perPasto[p] = aggiornati.filter((a) => a.pasto === p); });
    const generati = generaGiornata(perPasto, target);
    setRisultato({ generati, totali: calcolaTotali(generati) });
  };
  // Eliminazione alimento: scompare dalla selezione in alto e, se
  // la giornata è già generata, anche dalla lista generata; le
  // grammature degli alimenti rimasti vengono subito ricalcolate
  // per riequilibrare la giornata sui macro target (fissati esatti).
  const rimuovi = (pasto, nome) => {
    setScelti({ ...scelti, [pasto]: scelti[pasto].filter((n) => n !== nome) });
    if (!risultato || !risultato.generati.some((a) => a.pasto === pasto && a.nome === nome)) return;
    setRisultato(eliminaAlimentoGenerato(risultato.generati, pasto, nome, target));
  };

  // Swipe-elimina su un alimento della giornata generata: stesso
  // percorso, così selezione e risultato restano sempre allineati.
  const rimuoviGenerato = (pasto, nome) => rimuovi(pasto, nome);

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

  // Swipe a destra sulla riga fissata: annulla il fissaggio di quel
  // solo alimento (via grigio e dicitura) e lo rimette nel ricalcolo
  // con gli altri non fissati; gli altri fissati restano fissati.
  const annullaFissaggio = (pasto, nome) => {
    if (!risultato) return;
    // Sbloccato: via fissaggio e vecchia grammatura come ancora,
    // così nel ricalcolo varia insieme agli altri non fissati;
    // gli altri fissati restano esatti (grammiFissati conservati).
    const aggiornati = risultato.generati.map((a) => (a.pasto === pasto && a.nome === nome ? { ...a, fissato: false, grammiFissati: null, grammi: limitiAlimento(a).preferito } : a));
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

  // MOD su una giornata salvata: la carica in modifica nel
  // Generatore, sovrascrivendo selezione e giornata generata.
  // Grammature esatte: alimenti fissati, nessun ricalcolo finché
  // l'utente non modifica o rigenera.
  const apriInModifica = (giornata) => {
    const pastoGeneratore = (nome) => {
      const n = String(nome || '').toUpperCase();
      if (n.startsWith('COLAZIONE')) return 'Colazione';
      if (n.startsWith('PRANZO')) return 'Pranzo';
      if (n.startsWith('CENA')) return 'Cena';
      return 'Spuntino';
    };
    const nuoviScelti = { Colazione: [], Spuntino: [], Pranzo: [], Cena: [] };
    const generati = [];
    const nuoviTemporanei = [...temporanei];
    (giornata.pasti || []).forEach((x) => {
      const pasto = pastoGeneratore(x.pasto);
      (x.alimenti || []).forEach((a) => {
        if (!a?.nome) return;
        if (!nuoviScelti[pasto].includes(a.nome)) nuoviScelti[pasto].push(a.nome);
        const noto = tutti.find((t) => t.nome.toLowerCase() === a.nome.toLowerCase());
        const alimento = noto || arricchisciAlimento(a);
        if (!noto && !nuoviTemporanei.some((t) => t.nome.toLowerCase() === a.nome.toLowerCase())) nuoviTemporanei.push(alimento);
        const grammi = parseFloat(String(a.grammi).replace(',', '.')) || 0;
        generati.push({ ...alimento, pasto, grammi, fissato: true, grammiFissati: grammi });
      });
    });
    const indiceRiga = righe.findIndex((r) => r.nome && r.nome === giornata.riga);
    if (indiceRiga >= 0) setRigaIdx(indiceRiga);
    setTemporanei(nuoviTemporanei);
    setScelti(nuoviScelti);
    setRisultato(generati.length ? { generati, totali: calcolaTotali(generati) } : null);
    setSalvateAperte(false);
    setTimeout(() => { if (risultatoRef.current) risultatoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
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
                <strong style={{ color: '#4d0000' }}>{righe.length === 1 && (!r.nome || r.nome.trim().toLowerCase() === 'riga') ? '•' : (r.nome || 'Riga')}</strong>{'  '}<strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{'  '}<strong>C</strong>{r.carboidrati || '—'}{'  '}<strong>P</strong>{r.proteine || '—'}{'  '}<strong>G</strong>{r.grassi || '—'}
              </button>
            ))}
          </div>
          <div aria-hidden="true" style={{ borderTop: '2px solid #4d0000', margin: '14px -8px 0' }} />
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
                <select value="" onChange={(e) => aggiungi(pasto, e.target.value)} style={{ fontSize: 14, padding: '2px 4px', width: 36, flex: '0 0 36px', height: 31, fontWeight: 800, textAlign: 'center', background: '#fff', color: '#000' }} aria-label={`Aggiungi alimento ${pasto}`}>
                  <option value="">+</option>
                  {[...tutti].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>)}
                </select>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <input placeholder="Cerca alimento…" value={ricerca[pasto] || ''} onFocus={selezionaGrammatura} onClick={selezionaGrammatura} onChange={(e) => setRicerca({ ...ricerca, [pasto]: e.target.value })} style={{ fontSize: 13, padding: '2px 42px 2px 8px', width: '100%', minWidth: 0, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000', fontWeight: 700 }} aria-label={`Cerca alimento ${pasto}`} />
                  <IconaCodiceABarre label={`Codice a barre ${pasto}`} onClick={() => setCodiceAperto(codiceAperto[pasto] ? {} : { [pasto]: true })} />
                </div>
              </div>
              <CodiceABarre aperto={!!codiceAperto[pasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [pasto]: v })} onUsa={(alimento, salva) => {
                if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...extra.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                aggiungi(pasto, alimento.nome, alimento);
              }} />
              {(ricerca[pasto] || '').trim() && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                  {cercaAlimenti(ricerca[pasto], tutti, 8).map(({ alimento: a, motivo }) => (
                    <button key={a.nome} type="button" onClick={() => { aggiungi(pasto, a.nome); setRicerca({ ...ricerca, [pasto]: '' }); }} style={{ textAlign: 'left', background: '#fff', border: '1px solid #ddd', borderRadius: 6, padding: '7px 9px', fontSize: 13, cursor: 'pointer', color: '#000' }}><strong>{a.nome}</strong>{motivo && <span style={{ display: 'block', fontSize: 10, color: '#333' }}>{motivo}</span>} <span style={{ fontSize: 9, color: '#333' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span></button>
                  ))}
                  <CercaSulWeb ricerca={ricerca[pasto]} onUsa={(alimento, salva) => {
                    if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...extra.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                    else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                    aggiungi(pasto, alimento.nome, alimento);
                    setRicerca({ ...ricerca, [pasto]: '' });
                  }} />
                </div>
              )}
            </div>
          ))}
          <div style={{ fontSize: 12, color: '#666', marginTop: 8 }}>Alimento non in lista? Aggiungilo con i valori per 100g:</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
            <input placeholder="Nome" value={personalizzato.nome} onChange={(e) => setPersonalizzato({ ...personalizzato, nome: e.target.value })} style={{ fontSize: 13, padding: '2px 6px', flex: 1, minWidth: 0, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000' }} />
            {['c', 'p', 'g'].map((k) => (
              <input key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={personalizzato[k]} onChange={(e) => setPersonalizzato({ ...personalizzato, [k]: e.target.value })} style={{ fontSize: 13, padding: '2px 4px', width: 44, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000' }} />
            ))}
            <button type="button" aria-label="Aggiungi alimento" style={{ background: '#4d0000', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 12px', height: 31, fontSize: 13, fontWeight: 800, cursor: 'pointer' }} onClick={() => {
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
        <div style={{ fontSize: 11, color: '#666', textAlign: 'center', margin: '0 0 8px' }}>Scorri a sinistra: elimina - Scorri a destra: annulla fix.</div>
      )}
      {risultato && (
        <div ref={risultatoRef} style={riquadro}>
          <h2 style={titolo}>GIORNATA GENERATA — {righe.length === 1 && (!riga.nome || riga.nome.trim().toLowerCase() === 'riga') ? '•' : (riga.nome || 'Riga macro')}</h2>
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
                      onDestra={a.fissato ? () => annullaFissaggio(pasto, a.nome) : undefined}
                      stileContenitore={{ marginBottom: 3 }}
                      stilePrimoPiano={{ fontSize: 13, lineHeight: 1.15, display: 'flex', alignItems: 'center', gap: 6, padding: '1px 4px', background: a.fissato ? '#e6e6e6' : 'transparent', color: '#000', borderRadius: 6 }}
                    >
                      <span style={{ flex: 1, minWidth: 0 }}>{a.nome}{a.fissato && <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: '#666' }}>modificato · fissato</span>}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={formattaGrammi(a.grammi)}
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
              <span style={{ color: '#000' }}><strong>Totali:</strong> <strong>K</strong>{formattaPreciso(risultato.totali.kcal)}{'  '}<strong>C</strong>{formattaPreciso(risultato.totali.c)}{'  '}<strong>P</strong>{formattaPreciso(risultato.totali.p)}{'  '}<strong>G</strong>{formattaPreciso(risultato.totali.g)}</span><br />
              <span style={{ color: '#4d0000' }}><strong>Target:</strong> <strong>K</strong>{target.kcal}{'  '}<strong>C</strong>{target.c}{'  '}<strong>P</strong>{target.p}{'  '}<strong>G</strong>{target.g}</span><br />
              <span style={{ color: '#888', fontWeight: 400 }}>Scarto: K{formattaScartoPreciso(risultato.totali.kcal - target.kcal)}{'  '}C{formattaScartoPreciso(risultato.totali.c - target.c)}{'  '}P{formattaScartoPreciso(risultato.totali.p - target.p)}{'  '}G{formattaScartoPreciso(risultato.totali.g - target.g)}</span>
              {Math.abs(risultato.totali.kcal - target.kcal) > 80 && <div style={{ marginTop: 6 }}>Con questi alimenti i macro non tornano del tutto: prova ad aggiungere una fonte di {risultato.totali.c < target.c ? 'carboidrati' : risultato.totali.p < target.p ? 'proteine' : 'grassi'} o a cambiare qualche alimento, poi rigenera.</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              {onSalva && <button type="button" className="btn" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => onSalva(giornataGenerata())}>SALVA IN<br />GIORNATE</button>}
              {onSalvaDiario && <button type="button" className="btn secondario" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => { setGiornataDiario(null); setConfermaDiario(new Date().toLocaleDateString('en-CA')); }}>SALVA DIARIO<br />SU OGGI</button>}
              {onSalvaDiario && <button type="button" className="btn secondario" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => { setGiornataDiario(null); setCalendarioDiario(new Date()); }}>SALVA DIARIO<br />SU DATA</button>}
            </div>
          </div>
        </div>
      )}
      {(dati.giornateAlimentari || []).length > 0 && (
        <div style={riquadro}>
          <button type="button" onClick={() => setSalvateAperte(!salvateAperte)} style={{ ...titolo, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}>{salvateAperte ? '▾' : '▸'} GIORNATE SALVATE ({(dati.giornateAlimentari || []).length})</button>
          <Tendina aperto={salvateAperte}>
            <div style={corpo}>
              {[...(dati.giornateAlimentari || [])].map((giornata, indiceOriginale) => ({ giornata, indiceOriginale })).reverse().map(({ giornata, indiceOriginale: i }, posizione) => (
                <div key={i} style={{ marginBottom: 8, fontSize: 12.5, ...(posizione > 0 ? { borderTop: '1px solid #b4b4b4', paddingTop: 8 } : {}) }}>
                  <div style={{ display: 'flex', alignItems: 'center', lineHeight: 1 }}><TestoScorrevole attivo={(giornata.riga || 'Giornata').length > 25} style={{ flex: '0 1 auto', color: '#4d0000', fontWeight: 700 }}>{giornata.riga || 'Giornata'}</TestoScorrevole>
                  {onSalvaDiario && ['OGGI','DATA'].map((etichetta) => <button key={etichetta} type="button" aria-label={`Salva diario ${etichetta.toLowerCase()}`} onClick={() => { setGiornataDiario(giornata); if (etichetta === 'OGGI') setConfermaDiario(new Date().toLocaleDateString('en-CA')); else setCalendarioDiario(new Date()); }} style={{ background: 'none', border: 'none', padding: 0, marginLeft: 6, cursor: 'pointer', verticalAlign: 'middle' }}><svg width="34" height="34" viewBox="0 0 34 34"><rect x="2" y="4" width="30" height="27" rx="4" fill="#4d0000"/><rect x="5" y="11" width="24" height="17" fill="#fff"/><text x="17" y="23" textAnchor="middle" fontSize="8" fontWeight="800" fill="#000">{etichetta}</text></svg></button>)}
                  { onRinomina && <button type="button" onClick={() => { setGiornataDaRinominare(i); setNuovoNomeGiornata(giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ background: 'none', border: 'none', color: '#4d0000', fontSize: 16, cursor: 'pointer', marginLeft: 6, padding: 0 }}>✎</button>}<button type="button" onClick={() => setGiornataDaModificare(giornata)} aria-label="Apri giornata in modifica" style={{ background: 'none', border: 'none', color: '#888', fontSize: 12, fontWeight: 700, cursor: 'pointer', marginLeft: 'auto', padding: 0 }}>MOD</button>{onElimina && <button type="button" onClick={() => setGiornataDaEliminare(i)} aria-label="Elimina giornata" style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', marginLeft: 8, padding: 0 }}>×</button>}</div>
                  <div style={{ lineHeight: 1.15, marginBottom: 4 }}><strong>K</strong>{formattaPreciso(giornata.totali?.kcal)} <strong>C</strong>{formattaPreciso(giornata.totali?.c)}{'  '}<strong>P</strong>{formattaPreciso(giornata.totali?.p)}{'  '}<strong>G</strong>{formattaPreciso(giornata.totali?.g)}</div>
                  {(giornata.pasti || []).filter((x) => (x.alimenti || []).length > 0).map((x, j) => <div key={j}><strong>{x.pasto.charAt(0).toUpperCase() + x.pasto.slice(1).toLowerCase()}:</strong> {(x.alimenti || []).map((a) => `${a.nome} ${formattaGrammi(a.grammi)}g`).join(' · ')}</div>)}
                </div>
              ))}
            </div>
          </Tendina>
        </div>
      )}
      {calendarioDiario && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div onTouchStart={(e) => { e.currentTarget.dataset.x = e.touches[0].clientX; }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - Number(e.currentTarget.dataset.x || 0); if (Math.abs(dx) > 40) setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + (dx < 0 ? 1 : -1), 1)); }} style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, color: '#4d0000' }}>
              <button type="button" className="btn calendario-mese" onClick={() => setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() - 1, 1))}>‹</button>
              <span>{calendarioDiario.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</span>
              <button type="button" className="btn calendario-mese" onClick={() => setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + 1, 1))}>›</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginTop: 14 }}>
              {['LUN','MAR','MER','GIO','VEN','SAB','DOM'].map((giorno) => <div key={giorno} style={{ fontSize: 11, fontWeight: 800, color: '#888' }}>{giorno}</div>)}
              {Array.from({ length: (new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth(), 1).getDay() + 6) % 7 }).map((_, i) => <div key={`vuoto-${i}`} />)}
              {Array.from({ length: new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + 1, 0).getDate() }, (_, i) => i + 1).map((giorno) => {
                const data = new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth(), giorno).toLocaleDateString('en-CA');
                const oggi = data === new Date().toLocaleDateString('en-CA'); return <button key={giorno} type="button" className={`btn calendario-giorno${oggi ? ' calendario-oggi' : ''}`} style={{ padding: '8px 0', ...(oggi ? { background: '#4d0000', color: '#fff' } : {}) }} onClick={() => { setCalendarioDiario(null); setConfermaDiario(data); }}>{giorno}</button>;
              })}
            </div>
            <button type="button" className="btn calendario-annulla" style={{ width: '100%', marginTop: 14 }} onClick={() => setCalendarioDiario(null)}>Annulla</button>
          </div>
        </div>
      )}
      {confermaDiario && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#000' }}>Salvare nel diario del {confermaDiario.split('-').reverse().join('-')}?</div>
            <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Altri dati segnati nel diario di questa data saranno sovrascritti.</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
              <button type="button" className="btn secondario" style={{ flex: 1 }} onClick={() => { setConfermaDiario(null); setDataDiario(''); }}>Annulla</button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => { const data = confermaDiario; setConfermaDiario(null); setDataDiario(''); onSalvaDiario(giornataDiario || giornataGenerata(), data); setGiornataDiario(null); }}>Conferma</button>
            </div>
          </div>
        </div>
      )}
      {giornataDaModificare && (
        <ConfermaCentrale
          titolo="Aprire in modifica?"
          sottotitolo="La modifica sovrascriverà i dati presenti."
          onAnnulla={() => setGiornataDaModificare(null)}
          onConferma={() => { const giornata = giornataDaModificare; setGiornataDaModificare(null); apriInModifica(giornata); }}
        />
      )}
      {giornataDaRinominare !== null && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, color: '#4d0000' }}>Rinomina giornata</div>
            <input value={nuovoNomeGiornata} onChange={(e) => setNuovoNomeGiornata(e.target.value)} style={{ width: '100%', marginTop: 14, padding: '10px 12px', border: '1px solid #b4b4b4', borderRadius: 9, boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setGiornataDaRinominare(null)} style={{ flex: 1, background: '#fff', color: '#000', border: '1px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
              <button type="button" onClick={() => { const indice = giornataDaRinominare; setGiornataDaRinominare(null); onRinomina(indice, nuovoNomeGiornata.trim()); }} style={{ flex: 1, background: 'linear-gradient(90deg,#3a0000,#4d0000 50%,#3a0000)', color: '#fff', border: 'none', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Conferma</button>
            </div>
          </div>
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
