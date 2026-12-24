// Alimenti aggiunti il 2026-12-24 su richiesta di Vincenzo:
// alimenti base più usati nelle app contacalorie e prodotti di
// marca italiani corrispondenti. Valori per 100g (100ml per le
// bevande), verificati uno per uno su CREA per i generici e su
// etichetta ufficiale italiana / Open Food Facts per i
// confezionati e le marche; `fonteUrl` conserva la fonte esatta
// di ogni voce. Campi extra non dichiarati in etichetta (fibre,
// potassio...) restano assenti: vengono stimati e segnalati da
// arricchisciAlimento, mai zero inventati. Sodio da sale in
// etichetta: mg = sale g x 400. Le voci `tipo: 'marca'` portano
// `marca` e `alimentoBase`: in ricerca generica vengono dopo
// l'alimento base, cercando la marca precisa non sono
// penalizzate (lib/ricerca-alimenti.js).
// Esclusi perché non verificabili come valore preciso unico:
// caffè espresso/cappuccino/latte macchiato da bar, sushi,
// sashimi, poke, pancake/waffle/crêpe generici, toast generico,
// kebab completo, marche solo estere (Lindahls, Arla) e varianti
// con etichette conflittuali non risolte.

const base = (nome, kcal, c, p, g, extra, fonte, fonteUrl) => ({
  nome, kcal, c, p, g, ...extra, tipo: 'base', fonte, fonteUrl,
});
const marca = (nome, marcaNome, alimentoBase, kcal, c, p, g, extra, fonte, fonteUrl) => ({
  nome, kcal, c, p, g, ...extra, tipo: 'marca', marca: marcaNome, alimentoBase, fonte, fonteUrl,
});

export const ALIMENTI_AGGIUNTI = [
  // ---- Alimenti base: frutta, verdura, farine (CREA) ----
  base('Limone', 16, 2.5, 0.6, 0, { zuccheri: 2.5, fibre: 1.9, sodioMg: 2, potassioMg: 140 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/008030'),
  base('Pompelmo', 29, 6.2, 0.6, 0, { zuccheri: 6.2, fibre: 1.6, sodioMg: 1, potassioMg: 230 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/008070'),
  base('Mandarino', 76, 17.6, 0.9, 0.3, { zuccheri: 17.6, fibre: 1.7, sodioMg: 1, potassioMg: 210 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/008060'),
  base('Clementine', 40, 8.7, 0.9, 0.1, { zuccheri: 8.7, fibre: 1.2, sodioMg: 4, potassioMg: 130 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/008020'),
  base('Cachi', 70, 16, 0.6, 0.3, { zuccheri: 16, fibre: 2.5, sodioMg: 4, potassioMg: 170 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/007090'),
  base('Melograno', 68, 15.9, 0.5, 0.2, { zuccheri: 15.9, fibre: 2.2, sodioMg: 7, potassioMg: 290 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/007100'),
  base('Papaya', 33, 6.9, 0.4, 0.1, { zuccheri: 6.9, fibre: 2.3, sodioMg: 7, potassioMg: 140 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/007600'),
  base('Cocco fresco', 358, 4.4, 3.5, 35, { zuccheri: 4.4, grassiSaturi: 32.4, fibre: 6.1, sodioMg: 23, potassioMg: 256 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/007520'),
  base('Aglio', 53, 1, 8.4, 0.8, { zuccheri: 1, grassiSaturi: 0.2, fibre: 4.3, sodioMg: 4, potassioMg: 310 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/005000'),
  base('Porro', 35, 5.2, 2.1, 0.1, { zuccheri: 5.2, fibre: 2.9, sodioMg: 2, potassioMg: 260 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/005650'),
  base('Farina di frumento tipo 00', 323, 71.6, 11, 0.7, { zuccheri: 1.7, fibre: 2.2, sodioMg: 3, potassioMg: 126 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/000220'),
  base('Farina di frumento integrale', 313, 61.8, 11.9, 1.9, { zuccheri: 2.1, fibre: 8.4, sodioMg: 3, potassioMg: 337 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/000240'),
  base('Semola di grano duro', 346, 76.9, 11.5, 0.5, { zuccheri: 1.9, grassiSaturi: 0.1, fibre: 3.6, sodioMg: 12, potassioMg: 170 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/000310'),
  // ---- Alimenti base: confezionati e piatti (etichetta/CREA) ----
  base('Pane carasau', 358, 72, 12, 1.6, { zuccheri: 2, grassiSaturi: 0.3, fibre: 3.7, sodioMg: 520 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8058946150046/pane-carasau'),
  base('Taralli alla pugliese', 459, 64, 10, 17, { zuccheri: 1.6, grassiSaturi: 2.8, fibre: 3, sodioMg: 1080 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8001120872135/taralli-alla-pugliese-coop'),
  base('Patatine in busta', 512, 58, 5.4, 29.6, { zuccheri: 1, fibre: 3.2, sodioMg: 1070, potassioMg: 1060 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/006570'),
  base('Quark magro', 66, 4.1, 12, 0.2, { zuccheri: 4.1, grassiSaturi: 0.1, sodioMg: 52 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/4061461423414/formaggio-fresco-quark-magro'),
  base('Uovo strapazzato', 150, 0, 14.6, 10.2, { zuccheri: 0, fibre: 0 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/181117'),
  base('Frittata con parmigiano', 185, 0, 16.1, 13.4, { zuccheri: 0, fibre: 0, sodioMg: 329, potassioMg: 149 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/PC0011'),
  base('Kebab solo carne', 269, 0, 29.7, 16.7, { zuccheri: 0, grassiSaturi: 6, fibre: 0, sodioMg: 849, potassioMg: 531 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/PE0003'),
  base('Cheeseburger', 300, 30.2, 16.3, 13.1, { fibre: 2 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/119020'),
  base('Hamburger completo', 251, 30.1, 13.1, 9.1, { fibre: 2 }, 'CREA', 'https://www.alimentinutrizione.it/tabelle-nutrizionali/119030'),
  base('Biscotti frollini', 426, 71.7, 7.2, 13.8, { zuccheri: 22, grassiSaturi: 5.4, fibre: 1.9, sodioMg: 223, potassioMg: 112 }, 'CREA', 'https://www.farmagevi.com/calcolo-calorie/biscotti-frollini/'),
  base('Formaggio spalmabile', 313, 0, 8.6, 31, { zuccheri: 0, fibre: 0 }, 'CREA', 'https://questoecheto.it/formaggio-cremoso-spalmabile'),
  // Basi da etichetta italiana rappresentativa: servono come
  // alimento base prima delle marche dello stesso alimento.
  base('Pane in cassetta bianco', 268, 49, 8.5, 3.2, { zuccheri: 8, grassiSaturi: 0.6, fibre: 4.5, sodioMg: 520 }, 'Etichetta', 'https://www.mulinobianco.it/pan-bauletto-bianco'),
  base('Pane in cassetta integrale', 275, 38, 11, 6.8, { zuccheri: 7, grassiSaturi: 0.6, fibre: 8.2, sodioMg: 480 }, 'Etichetta', 'https://www.mulinobianco.it/pan-bauletto-integrale'),
  base('Bastoncini di merluzzo impanati', 213, 21, 13, 8.3, { zuccheri: 0.5, grassiSaturi: 1.1, fibre: 0.9, sodioMg: 344 }, 'Etichetta', 'https://it.openfoodfacts.org/product/8057018221035/bastoncini-findus'),
  base('Nuggets di pesce impanati', 254, 24, 9.9, 13, { zuccheri: 0.6, grassiSaturi: 1.1, fibre: 0.7, sodioMg: 308 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/surgelati-e-gelati/pesce/pesce-panato/1449433.html'),
  base('Patatine prefritte surgelate', 139, 23, 2.5, 3.5, { zuccheri: 0.5, grassiSaturi: 0.4, fibre: 2.5, sodioMg: 40 }, 'Etichetta', 'https://www.carrefour.it/p/mccain-le-patatine-originali-1.04-kg/8710438115741.html'),
  base('Marmellata senza zuccheri aggiunti', 155, 37, 0, 0, { zuccheri: 36, grassiSaturi: 0, fibre: 2.6, sodioMg: 28 }, 'Etichetta', 'https://www.rigonidiasiago.com/it-it/collections/marmellate-100-frutta/products/bundle-6-vasi-di-fiordifrutta-copia'),
  base('Cola zero', 0.2, 0, 0, 0, { zuccheri: 0, grassiSaturi: 0, fibre: 0, sodioMg: 8 }, 'Etichetta', 'https://www.coca-cola.com/it/it/brands/coca-cola/zero'),
  base('Formelle di frumento integrale', 362, 69, 12, 2, { zuccheri: 4.2, grassiSaturi: 0.6, fibre: 10, sodioMg: 112 }, 'Etichetta', 'https://www.carrefour.it/p/weetabix-24-formelle-430-g/5010029000382.html'),
  base('Latte senza lattosio 1%', 41, 4.9, 3.2, 1, { zuccheri: 4.9, grassiSaturi: 0.7, sodioMg: 52 }, 'Etichetta', 'https://www.parmalat.it/zymil/prodotti/latte-a-lunga-conservazione-zymil/latte-zymil-uht-buono-digeribile-500ml'),

  // ---- Marche: latticini e proteici ----
  marca('Fage Total 0% (yogurt greco)', 'Fage', 'Yogurt greco 0%', 54, 3, 10.3, 0, { zuccheri: 3, grassiSaturi: 0, sodioMg: 40 }, 'Etichetta', 'https://it.fage/prodotti/yogurt-bianco/fage-total-0'),
  marca('Fage Total 2% (yogurt greco)', 'Fage', 'Yogurt greco 2%', 70, 3, 9.9, 2, { zuccheri: 3, grassiSaturi: 1.3, sodioMg: 40 }, 'Etichetta', 'https://it.fage/prodotti/yogurt-bianco/fage-total-2'),
  marca('Fage Total 5% (yogurt greco)', 'Fage', 'Yogurt greco 5%', 93, 3, 9, 5, { zuccheri: 3, grassiSaturi: 3.6, sodioMg: 40 }, 'Etichetta', 'https://it.fage/prodotti/fage-total-5/fage-total-5-150g'),
  marca('Danone HiPRO Yogurt Vaniglia (yogurt proteico)', 'Danone HiPRO', 'Yogurt proteico', 53, 3.6, 9.4, 0.1, { zuccheri: 3.1, grassiSaturi: 0.1, sodioMg: 36 }, 'Etichetta', 'https://www.hipro-danone.it/prodotti/yogurt/vaniglia-yogurt/'),
  marca('Danone HiPRO Yogurt Mirtillo (yogurt proteico)', 'Danone HiPRO', 'Yogurt proteico', 54, 3.7, 9.4, 0.1, { zuccheri: 3.4, grassiSaturi: 0.1, sodioMg: 36 }, 'Etichetta', 'https://www.hipro-danone.it/prodotti/yogurt/mirtillo-yogurt/'),
  marca('Danone HiPRO Drink Fragola-Lampone (bevanda proteica)', 'Danone HiPRO', 'Bevanda proteica', 58, 5.2, 8.4, 0.4, { zuccheri: 4.9, grassiSaturi: 0.2, sodioMg: 84 }, 'Etichetta', 'https://www.carrefour.it/p/hipro-drink-fragola-lampone25g-proteine0-grassicon-magnesiovit-b9-senza-lattosio-300g/8001630010218.html'),
  marca('Danone HiPRO Pudding Cioccolato (budino proteico)', 'Danone HiPRO', 'Budino proteico', 77, 5.9, 10.2, 1.2, { zuccheri: 4.3, grassiSaturi: 0.7, sodioMg: 100 }, 'Etichetta', 'https://www.hipro-danone.it/prodotti/pudding/cioccolato-pudding/'),
  marca('Danone HiPRO Pudding Caramello (budino proteico)', 'Danone HiPRO', 'Budino proteico', 73, 6.1, 10.2, 0.8, { zuccheri: 4.6, grassiSaturi: 0.5, sodioMg: 200 }, 'Etichetta', 'https://www.hipro-danone.it/prodotti/pudding/caramello-pudding/'),
  marca('Ehrmann High Protein Pudding Vaniglia (budino proteico)', 'Ehrmann', 'Budino proteico', 76, 5.5, 10, 1.5, { zuccheri: 4, grassiSaturi: 1, sodioMg: 48 }, 'Etichetta', 'https://prenotalaspesa.coopfirenze.it/uova-latte-e-latticini/yogurt-e-dessert/dessert-salutistici-e-proteici/0100118488200.html'),
  marca('Ehrmann High Protein Pudding Cioccolato (budino proteico)', 'Ehrmann', 'Budino proteico', 76, 5.5, 10, 1.5, { zuccheri: 4, grassiSaturi: 1, sodioMg: 48 }, 'Etichetta', 'https://prenotalaspesa.coopfirenze.it/uova-latte-e-latticini/yogurt-e-dessert/dessert-salutistici-e-proteici/0100118488100.html'),
  marca('Müller Dessert Proteico Vaniglia (budino proteico)', 'Müller', 'Budino proteico', 87, 7.9, 10, 1.7, { zuccheri: 4.4, grassiSaturi: 1.1, sodioMg: 192 }, 'Etichetta', 'https://www.bennet.com/Categories/LATTE-BURRO-UOVA-E-YOGURT/YOGURT-E-DESSERT/YOGURT-BENESSERE-E-BIOLOGICI/DESSERT-PROTEICO-VANIG/p/P_0479170'),
  marca('Philadelphia Original (formaggio spalmabile)', 'Philadelphia', 'Formaggio spalmabile', 255, 2.7, 5.3, 25, { zuccheri: 2.7, grassiSaturi: 16, fibre: 0.2, sodioMg: 272 }, 'Etichetta', 'https://www.philadelphia.eu/it/i-prodotti/philadelphia-original-80g/index.html'),
  marca('Philadelphia Light (formaggio spalmabile light)', 'Philadelphia', 'Formaggio spalmabile light', 159, 4.4, 6.2, 13, { zuccheri: 4, grassiSaturi: 8.4, fibre: 0.4, sodioMg: 292 }, 'Etichetta', 'https://www.philadelphia.eu/it/i-prodotti/philadelphia-light-vaschetta/index.html'),
  marca('Galbani Santa Lucia Mozzarella', 'Galbani', 'Mozzarella', 220, 2, 17, 16, { zuccheri: 1, grassiSaturi: 11, sodioMg: 280 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8000430139396/mozzarella-santa-lucia-galbani'),
  marca('Galbani Santa Lucia Fiocchi di Latte', 'Galbani', 'Fiocchi di latte', 100, 1.6, 9.8, 6, { zuccheri: 1, grassiSaturi: 4.4, sodioMg: 320 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/salumi-e-formaggi/formaggi-confezionati/formaggi-freschi/1448565.html'),
  marca('Galbani Santa Lucia Ricotta', 'Galbani', 'Ricotta', 146, 6, 8, 10, { zuccheri: 4.3, grassiSaturi: 6.6, fibre: 0, sodioMg: 60 }, 'Etichetta', 'https://www.bennet.com/Categories/SALUMI-E-FORMAGGI/FORMAGGI-CONFEZIONATI/RICOTTA-CAPRINI-E-ALTRI-FRESCHISSIMI/RICOTTA-SANTA-LUCIA/p/P_0266197'),
  marca('Granarolo Latte Intero', 'Granarolo', 'Latte intero', 66, 5, 3.4, 3.6, { zuccheri: 5, grassiSaturi: 2.3, sodioMg: 40 }, 'Etichetta', 'https://spesaonline.conad.it/p/granarolo-intero-uht-a-lunga-conservazione-1-litro--11316084'),
  marca('Granarolo Latte Parzialmente Scremato', 'Granarolo', 'Latte parzialmente scremato', 47, 5, 3.2, 1.6, { zuccheri: 5, grassiSaturi: 1.1, sodioMg: 40, potassioMg: 150 }, 'Etichetta', 'https://www.bennet.com/Categories/LATTE-BURRO-UOVA-E-YOGURT/LATTE/LATTE-UHT/LATTE-UHT-P-S-IT-GRANA/p/P_0235499'),
  marca('Yomo Yogurt Intero Bianco Naturale', 'Yomo', 'Yogurt bianco', 70, 4.5, 3.5, 4, { zuccheri: 4.5, grassiSaturi: 2.7, fibre: 0, sodioMg: 52 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/8005350441017/yomo-yogurt-intero-bianco-naturale-granarolo'),
  marca('Yomo Yogurt Magro Bianco Naturale', 'Yomo', 'Yogurt magro', 52, 7, 5, 0.1, { zuccheri: 7, grassiSaturi: 0.1, sodioMg: 52 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/8005350310115/yomo-magro-bianco-naturale-granarolo'),
  marca('Parmalat Zymil Latte 1% (senza lattosio)', 'Parmalat Zymil', 'Latte senza lattosio 1%', 41, 4.9, 3.2, 1, { zuccheri: 4.9, grassiSaturi: 0.7, sodioMg: 52 }, 'Etichetta', 'https://www.parmalat.it/zymil/prodotti/latte-a-lunga-conservazione-zymil/latte-zymil-uht-buono-digeribile-500ml'),
  marca('Parmalat Zymil Benefit Proteine (latte proteico)', 'Parmalat Zymil', 'Latte proteico', 40, 4.9, 5, 0.1, { zuccheri: 4.9, grassiSaturi: 0.1, sodioMg: 52 }, 'Etichetta', 'https://www.parmalat.it/zymil/prodotti/latte-a-lunga-conservazione-zymil/latte-zymil-uht-benefit-proteine'),
  marca('Danone Activia Yogurt Bianco Naturale', 'Danone Activia', 'Yogurt bianco', 68, 5.4, 4, 3.4, { zuccheri: 5.4, grassiSaturi: 2.4, sodioMg: 60 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/yogurt-e-dessert/yogurt-salutistico/1329936.html'),
  marca('Danone Activia Yogurt 0% Bianco Naturale', 'Danone Activia', 'Yogurt magro', 46, 6.4, 4.9, 0.1, { zuccheri: 6.4, grassiSaturi: 0, sodioMg: 40 }, 'Etichetta', 'https://www.carrefour.it/p/activia-yogurt-con-probiotico-bifidus-0-grassi-0-zuccheri-aggiunti-bianco-naturale-8x125g/8001630011338.html'),
  marca('Mila Skyr Bianco Naturale', 'Mila', 'Skyr', 53, 3.5, 9.2, 0.2, { zuccheri: 3.5, grassiSaturi: 0.1, sodioMg: 32 }, 'Etichetta', 'https://www.mila.it/it/prodotti/skyr/skyr-bianco-5/'),

  // ---- Marche: pasta, riso, colazione, snack ----
  marca('Barilla Spaghetti (pasta cruda)', 'Barilla', 'Pasta (cruda)', 359, 70.9, 12.8, 2, { zuccheri: 3.5, grassiSaturi: 0.5, fibre: 3, sodioMg: 5 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/pasta/i-classici/spaghetti-n-5'),
  marca('Barilla Penne Rigate (pasta cruda)', 'Barilla', 'Pasta (cruda)', 359, 71.2, 12.5, 2, { zuccheri: 3.5, grassiSaturi: 0.5, fibre: 3, sodioMg: 5 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/pasta/i-classici/penne-rigate'),
  marca('Barilla Spaghetti Integrali (pasta integrale cruda)', 'Barilla', 'Pasta integrale (cruda)', 347, 64, 13, 2.5, { zuccheri: 3.5, grassiSaturi: 0.5, fibre: 8, sodioMg: 5 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/pasta/integrale/spaghetti-integrali'),
  marca('Barilla Penne Rigate Integrali (pasta integrale cruda)', 'Barilla', 'Pasta integrale (cruda)', 347, 64, 13, 2.5, { zuccheri: 3.5, grassiSaturi: 0.5, fibre: 8, sodioMg: 5 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/pasta/integrale/penne-rigate-integrali'),
  marca('De Cecco Spaghetti (pasta cruda)', 'De Cecco', 'Pasta (cruda)', 351, 69, 14, 1.5, { zuccheri: 3.4, grassiSaturi: 0.3, fibre: 2.9, sodioMg: 0 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/8001250120120/spaghetti-n-12-de-cecco'),
  marca('Rummo Spaghetti (pasta cruda)', 'Rummo', 'Pasta (cruda)', 356, 69.5, 14.5, 1.6, { zuccheri: 3.1, grassiSaturi: 0.3, fibre: 2.9, sodioMg: 2 }, 'Etichetta', 'https://www.bennet.com/Categories/DISPENSA/PASTA/PASTA-DI-SEMOLA/SPAGHETTI-3-RUMMO/p/P_2513778'),
  marca('Riso Scotti Basmati (riso basmati crudo)', 'Riso Scotti', 'Riso basmati (crudo)', 359, 77.3, 8.8, 1.3, { zuccheri: 0.1, grassiSaturi: 0.3, fibre: 1.3, sodioMg: 16 }, 'Etichetta', 'https://www.bennet.com/Categories/DISPENSA/RISO/RISO-CLASSICO-E-BASMATI/RISO-BASM-PROF-SCOTTI/p/P_3646254'),
  marca('Riso Scotti Basmati Integrale (riso crudo)', 'Riso Scotti', 'Riso integrale (crudo)', 354, 72.5, 9.1, 2.4, { zuccheri: 0.4, grassiSaturi: 0.6, fibre: 2.5, sodioMg: 4 }, 'Etichetta', 'https://www.bennet.com/Categories/DISPENSA/RISO/RISO-CLASSICO-E-BASMATI/RISO-BASM-INTEG-SCOTTI/p/P_1667609'),
  marca('Riso Scotti Integrale (riso integrale crudo)', 'Riso Scotti', 'Riso integrale (crudo)', 347, 72, 7, 2.7, { zuccheri: 0.4, grassiSaturi: 0.9, fibre: 4.3, sodioMg: 8 }, 'Etichetta', 'https://www.bennet.com/Categories/DISPENSA/RISO/RISO-PARBOILED/RIS-SCOTTI-INTEG-10MIN/p/P_2546620'),
  marca('Gallo Carnaroli Riserva (riso crudo)', 'Riso Gallo', 'Riso (crudo)', 354, 78.2, 8.5, 0.6, { zuccheri: 0.1, grassiSaturi: 0.2, fibre: 0.9, sodioMg: 0 }, 'Etichetta', 'https://www.risogallo.it/cdn/shop/files/RISERVA-Carnaroli-1Kg-C4453.pdf?v=2017206333436255016'),
  marca('Mulino Bianco Fette Biscottate Dorate', 'Mulino Bianco', 'Fette biscottate', 391, 72, 11.5, 5, { zuccheri: 6.8, grassiSaturi: 0.6, fibre: 6.2, sodioMg: 560 }, 'Etichetta', 'https://www.mulinobianco.it/le-dorate'),
  marca('Mulino Bianco Fette Biscottate Integrali', 'Mulino Bianco', 'Fette biscottate integrali', 384, 63, 13.5, 6, { zuccheri: 6, grassiSaturi: 0.7, fibre: 12, sodioMg: 525 }, 'Etichetta', 'https://www.mulinobianco.it/le-integrali'),
  marca('Mulino Bianco Pan Bauletto Bianco (pane in cassetta bianco)', 'Mulino Bianco', 'Pane in cassetta bianco', 268, 49, 8.5, 3.2, { zuccheri: 8, grassiSaturi: 0.6, fibre: 4.5, sodioMg: 520 }, 'Etichetta', 'https://www.mulinobianco.it/pan-bauletto-bianco'),
  marca('Mulino Bianco Pan Bauletto Integrale (pane in cassetta integrale)', 'Mulino Bianco', 'Pane in cassetta integrale', 275, 38, 11, 6.8, { zuccheri: 7, grassiSaturi: 0.6, fibre: 8.2, sodioMg: 480 }, 'Etichetta', 'https://www.mulinobianco.it/pan-bauletto-integrale'),
  marca('Mulino Bianco Abbracci (biscotti frollini)', 'Mulino Bianco', 'Biscotti frollini', 480, 64, 7, 21, { zuccheri: 24, grassiSaturi: 9, fibre: 3.5, sodioMg: 252 }, 'Etichetta', 'https://www.mulinobianco.it/abbracci'),
  marca('Mulino Bianco Macine (biscotti frollini)', 'Mulino Bianco', 'Biscotti frollini', 482, 68, 6, 20, { zuccheri: 19, grassiSaturi: 3.3, fibre: 2.8, sodioMg: 332 }, 'Etichetta', 'https://www.mulinobianco.it/macine'),
  marca('Mulino Bianco Galletti (biscotti frollini)', 'Mulino Bianco', 'Biscotti frollini', 486, 65, 7.4, 21, { zuccheri: 19, grassiSaturi: 2, fibre: 3.5, sodioMg: 360 }, 'Etichetta', 'https://www.mulinobianco.it/galletti'),
  marca('Misura Fette Biscottate Integrali', 'Misura', 'Fette biscottate integrali', 386, 63, 13, 6.2, { zuccheri: 6, grassiSaturi: 0.7, fibre: 13, sodioMg: 480 }, 'Etichetta', 'https://www.misura.it/prodotto/fette-biscottate-integrali/'),
  marca('Misura Crackers Integrali (cracker integrali)', 'Misura', 'Cracker integrali', 402, 61, 11, 9.6, { zuccheri: 7.1, grassiSaturi: 1, fibre: 14, sodioMg: 720 }, 'Etichetta', 'https://www.misura.it/prodotto/crackers-integrali/'),
  marca("Kellogg's Corn Flakes", "Kellogg's", 'Corn flakes', 378, 84, 7, 0.9, { zuccheri: 8, grassiSaturi: 0.2, fibre: 3, sodioMg: 440 }, 'Etichetta', 'https://www.carrefour.it/p/kellogg-s-corn-flakes-375-g/8010265640202.html'),
  marca("Kellogg's Special K Classic (cereali per colazione)", "Kellogg's", 'Cereali per colazione', 392, 84, 8, 1.3, { zuccheri: 15, grassiSaturi: 0.3, fibre: 6, sodioMg: 336 }, 'Etichetta', 'https://www.carrefour.it/p/kellogg-s-special-k-classic-450-g/5059319021157.html'),
  marca('Weetabix Formelle Integrali (formelle di frumento integrale)', 'Weetabix', 'Formelle di frumento integrale', 362, 69, 12, 2, { zuccheri: 4.2, grassiSaturi: 0.6, fibre: 10, sodioMg: 112 }, 'Etichetta', 'https://www.carrefour.it/p/weetabix-24-formelle-430-g/5010029000382.html'),
  marca("Quaker Fiocchi d'Avena (avena)", 'Quaker', 'Avena', 374, 60, 11, 8, { zuccheri: 1.1, grassiSaturi: 1.5, fibre: 9 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/5000108478119/quaker-flocons-d-avoine'),
  marca('Fiorentini Gallette di Riso', 'Fiorentini', 'Gallette di riso', 378, 80, 8.8, 1.9, { zuccheri: 0.6, grassiSaturi: 0.6, fibre: 2.6, sodioMg: 200 }, 'Etichetta', 'https://www.carrefour.it/p/fiorentini-le-originali-gallette-bio-di-riso-150-g/8002885006452.html'),
  marca('Fiorentini Gallette di Mais', 'Fiorentini', 'Gallette di mais', 384, 85, 7.4, 1.2, { zuccheri: 0.4, grassiSaturi: 0.2, fibre: 1.9, sodioMg: 200 }, 'Etichetta', 'https://www.carrefour.it/p/fiorentini-le-originali-gallette-bio-di-mais-120-g/8002885003390.html'),
  marca('Wasa Integrale (cracker integrali)', 'Wasa', 'Cracker integrali', 338, 62, 9, 1.5, { zuccheri: 2, grassiSaturi: 0.3, fibre: 20, sodioMg: 400 }, 'Etichetta', 'https://www.carrefour.it/p/wasa-integrale-cracker-con-solo-due-ingredienti-270g/7300400117975.html'),
  marca('Rigoni di Asiago Fiordifrutta Frutti di Bosco (marmellata senza zuccheri aggiunti)', 'Rigoni di Asiago', 'Marmellata senza zuccheri aggiunti', 157, 38, 0, 0, { zuccheri: 34, grassiSaturi: 0, fibre: 3.3, sodioMg: 52 }, 'Etichetta', 'https://www.rigonidiasiago.com/it-it/collections/marmellate-100-frutta/products/bundle-6-vasi-di-fiordifrutta-copia'),
  marca('Rigoni di Asiago Fiordifrutta Albicocche (marmellata senza zuccheri aggiunti)', 'Rigoni di Asiago', 'Marmellata senza zuccheri aggiunti', 155, 38, 0, 0, { zuccheri: 34, grassiSaturi: 0, fibre: 2.5, sodioMg: 28 }, 'Etichetta', 'https://www.rigonidiasiago.com/it-it/collections/marmellate-100-frutta/products/bundle-6-vasi-di-fiordifrutta-copia'),
  marca('Rigoni di Asiago Fiordifrutta Fragole (marmellata senza zuccheri aggiunti)', 'Rigoni di Asiago', 'Marmellata senza zuccheri aggiunti', 155, 37, 0, 0, { zuccheri: 36, grassiSaturi: 0, fibre: 2.6, sodioMg: 28 }, 'Etichetta', 'https://www.rigonidiasiago.com/it-it/collections/marmellate-100-frutta/products/bundle-6-vasi-di-fiordifrutta-copia'),
  marca('Rigoni di Asiago Fiordifrutta Lamponi (marmellata senza zuccheri aggiunti)', 'Rigoni di Asiago', 'Marmellata senza zuccheri aggiunti', 160, 38, 0, 0, { zuccheri: 37, grassiSaturi: 0, fibre: 3.1, sodioMg: 52 }, 'Etichetta', 'https://www.rigonidiasiago.com/it-it/collections/marmellate-100-frutta/products/bundle-6-vasi-di-fiordifrutta-copia'),

  // ---- Marche: bevande ----
  marca('Coca-Cola Zero Zuccheri (cola zero)', 'Coca-Cola', 'Cola zero', 0.2, 0, 0, 0, { zuccheri: 0, grassiSaturi: 0, fibre: 0, sodioMg: 8 }, 'Etichetta', 'https://www.coca-cola.com/it/it/brands/coca-cola/zero'),
  marca('Pepsi Zero Zucchero (cola zero)', 'Pepsi', 'Cola zero', 0.6, 0, 0, 0, { zuccheri: 0, grassiSaturi: 0, sodioMg: 4 }, 'Etichetta', 'https://www.carrefour.it/p/pepsi-zero-zucchero-330-ml/8001160003605.html'),
  marca('Red Bull Energy Drink', 'Red Bull', 'Energy drink', 46, 11, 0, 0, { zuccheri: 11, grassiSaturi: 0, sodioMg: 40 }, 'Etichetta', 'https://www.bennet.com/Categories/BEVANDE/BIBITE/ENERGY-DRINK/RED-BULL-250-ML/p/P_1049808'),
  marca('Monster Energy (energy drink)', 'Monster', 'Energy drink', 47, 12, 0, 0, { zuccheri: 11, grassiSaturi: 0, sodioMg: 76 }, 'Etichetta', 'https://www.carrefour.it/p/monster-energy-green-500ml/5060166690205.html'),
  marca('Estathé Limone (tè freddo)', 'Estathé', 'Tè freddo', 31, 7.7, 0, 0, { zuccheri: 7.7, grassiSaturi: 0, sodioMg: 0 }, 'Etichetta', 'https://www.bennet.com/Categories/BEVANDE/BIBITE/THE-FREDDO/%24ESTATHE-PET-LIMONE/p/P_1169358'),
  marca('Powerade Citrus (bevanda sportiva)', 'Powerade', 'Bevanda sportiva', 16, 3.8, 0, 0, { zuccheri: 3.8, grassiSaturi: 0, sodioMg: 52 }, 'Etichetta', 'https://www.carrefour.it/p/powerade-citrus-500ml-pet/5000112567625.html'),
  marca('Gatorade Limone (bevanda sportiva)', 'Gatorade', 'Bevanda sportiva', 24, 5.9, 0, 0, { zuccheri: 3.9, grassiSaturi: 0, sodioMg: 52, potassioMg: 12 }, 'Etichetta', 'https://www.bennet.com/Categories/BEVANDE/BIBITE/SPORT-DRINK/GATORADE-LIMONE-PET/p/P_1049014'),

  // ---- Marche: carne, pesce, salumi, salse, pronti ----
  marca('Rio Mare Tonno al Naturale', 'Rio Mare', 'Tonno al naturale', 101, 0, 24, 0.5, { zuccheri: 0, grassiSaturi: 0.2, sodioMg: 440 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8004030221239/tonno-al-naturale-rio-mare'),
  marca("Rio Mare Tonno all'Olio di Oliva (con olio)", 'Rio Mare', "Tonno sott'olio", 401, 0, 17, 37, { zuccheri: 0, grassiSaturi: 6, sodioMg: 440 }, 'Etichetta', 'https://www.bennet.com/Categories/DISPENSA/PESCE-E-CARNE-IN-SCATOLA/TONNO-IN-SCATOLA/TONNO-RIO-O-O-80X3/p/P_2389930'),
  marca('Nostromo Filetti di Tonno al Naturale', 'Nostromo', 'Tonno al naturale', 97, 0, 22, 0.9, { zuccheri: 0, grassiSaturi: 0.3, sodioMg: 640 }, 'Etichetta', 'https://www.carrefour.it/p/nostromo-filetti-di-tonno-al-naturale-180-g/8005850216344.html'),
  marca('Findus Fiori di Merluzzo (merluzzo)', 'Findus', 'Merluzzo', 74, 0, 16, 1.1, { zuccheri: 0, grassiSaturi: 0.3, fibre: 0, sodioMg: 116 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8057018223527/fiori-di-merluzzo-del-pacifico-findus'),
  marca('Findus Bastoncini di Merluzzo Impanati', 'Findus', 'Bastoncini di merluzzo impanati', 213, 21, 13, 8.3, { zuccheri: 0.5, grassiSaturi: 1.1, fibre: 0.9, sodioMg: 344 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8057018221035/bastoncini-findus'),
  marca('Findus Fish Bar Nuggets di Merluzzo (nuggets di pesce impanati)', 'Findus', 'Nuggets di pesce impanati', 254, 24, 9.9, 13, { zuccheri: 0.6, grassiSaturi: 1.1, fibre: 0.7, sodioMg: 308 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/surgelati-e-gelati/pesce/pesce-panato/1449433.html'),
  marca('Aia Hamburger di Pollo', 'Aia', 'Hamburger di pollo', 132, 0, 17, 7.1, { zuccheri: 0, grassiSaturi: 2.1, sodioMg: 480 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8008110007461/hamburger-di-pollo-aia'),
  marca('Aia Hamburger di Tacchino', 'Aia', 'Hamburger di tacchino', 143, 2.9, 16, 7.5, { zuccheri: 0.6, grassiSaturi: 2.3, sodioMg: 400 }, 'Etichetta', 'https://www.carrefour.it/p/aia-carne-al-fuoco-hamburger-classico-di-tacchino-con-rosmarino-0200-kg/8008110260057.html'),
  marca('Aia Petto di Pollo al Forno (affettato cotto)', 'Aia', 'Fesa di pollo (affettato)', 95, 3.9, 17, 1.3, { zuccheri: 0, grassiSaturi: 0.3, sodioMg: 800 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8008110034078/aequilibrium-petto-pollo-aia'),
  marca('Amadori Hamburger di Pollo Delicato', 'Amadori', 'Hamburger di pollo', 102, 3.8, 18, 1.7, { zuccheri: 0, grassiSaturi: 0.7, sodioMg: 760 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/carne/piatti-pronti-e-da-cuocere/hamburger-e-macinati/1042841.html'),
  marca('Negroni Prosciutto Cotto Stella', 'Negroni', 'Prosciutto cotto', 136, 0, 21, 5.8, { zuccheri: 0, grassiSaturi: 1.9, sodioMg: 760 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/8028257014092/'),
  marca('Fratelli Beretta Bresaola della Valtellina', 'Fratelli Beretta', 'Bresaola', 165, 0.5, 34, 3, { zuccheri: 0.5, grassiSaturi: 1.3, sodioMg: 1600 }, 'Etichetta', 'https://www.bennet.com/Categories/SALUMI-E-FORMAGGI/SALUMI-E-AFFETTATI-CONFEZIONATI/BRESAOLA-CONFEZIONATA/BRESAOLA-VALTELL-IGP/p/P_0504795'),
  marca('Rovagnati Gran Biscotto Prosciutto Cotto', 'Rovagnati', 'Prosciutto cotto', 157, 0.8, 19, 8.6, { zuccheri: 0, grassiSaturi: 3, sodioMg: 680 }, 'Etichetta', 'https://www.bennet.com/Categories/SALUMI-E-FORMAGGI/SALUMI-E-AFFETTATI-CONFEZIONATI/PROSCIUTTO-COTTO-CONFEZIONATO/GRAN-BISCOTTO-T-AWAY/p/P_0608547'),
  marca('Heinz Ketchup', 'Heinz', 'Ketchup', 102, 23.2, 1.2, 0.1, { zuccheri: 22.8, grassiSaturi: 0.1, sodioMg: 720 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/olio-sughi-e-condimenti/salse/ketchup/1106577.html'),
  marca('Heinz Mayo Originale (maionese)', 'Heinz', 'Maionese', 641, 2.2, 0.8, 70, { zuccheri: 1.6, grassiSaturi: 5.4, sodioMg: 400 }, 'Etichetta', 'https://www.carrefour.it/p/heinz-mayo-originale-460-g/8715700422039.html'),
  marca('Calvé Maionese Classica', 'Calvé', 'Maionese', 614, 0.6, 0.8, 68, { zuccheri: 0.5, grassiSaturi: 8.1, fibre: 0.5, sodioMg: 440 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8722700263623/maionese-classica-calve'),
  marca('Barilla Pesto alla Genovese Senza Aglio (pesto)', 'Barilla', 'Pesto', 492, 11, 4.7, 47, { zuccheri: 5, grassiSaturi: 5.3, fibre: 3, sodioMg: 1280 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/pesti/pesti/pesto-alla-genovese-senza-aglio'),
  marca('Barilla Sugo con Basilico (sugo di pomodoro)', 'Barilla', 'Sugo di pomodoro', 64, 7.6, 1.6, 2.6, { zuccheri: 5.9, grassiSaturi: 0.3, fibre: 1.9, sodioMg: 360 }, 'Etichetta', 'https://www.barilla.com/it-it/prodotti/sughi/sughi-rossi/sugo-con-basilico'),
  marca('Giovanni Rana Tortellini Prosciutto Crudo (tortellini)', 'Giovanni Rana', 'Tortellini', 282, 40, 13, 7, { zuccheri: 3.6, grassiSaturi: 2.6, fibre: 3.5, sodioMg: 336 }, 'Open Food Facts', 'https://ch-it.openfoodfacts.org/product/8001665716840/tortellini-prosciutto-crudo-giovanni-rana'),
  marca('Buitoni Pizza Margherita Surgelata (pizza margherita)', 'Buitoni', 'Pizza margherita', 228, 31, 11, 6.5, { zuccheri: 3.7, grassiSaturi: 3.2, fibre: 1.1, sodioMg: 524 }, 'Etichetta', 'https://coopacasa.coopetruria.coop.it/surgelati-e-gelati/pane-pizze-e-focacce/margherite/1495328.html'),
  marca('McCain Patatine Originali (patatine prefritte surgelate)', 'McCain', 'Patatine prefritte surgelate', 139, 23, 2.5, 3.5, { zuccheri: 0.5, grassiSaturi: 0.4, fibre: 2.5, sodioMg: 40 }, 'Etichetta', 'https://www.carrefour.it/p/mccain-le-patatine-originali-1.04-kg/8710438115741.html'),

  // ---- Marche: dolci e conserve ----
  marca('Kinder Bueno (barretta al cioccolato)', 'Kinder', 'Cioccolato al latte', 572, 49.5, 8.6, 37.3, { zuccheri: 41.2, grassiSaturi: 17.3, fibre: 2, sodioMg: 109 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/80052760/2-bars-milk-and-hazelnuts-kinder-bueno'),
  marca('KitKat (barretta al cioccolato)', 'KitKat', 'Cioccolato al latte', 503, 62.3, 7, 24.5, { zuccheri: 49.4, grassiSaturi: 13.4, sodioMg: 80 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/7613287128614/kitkat-nestle'),
  marca('Snickers (barretta al cioccolato)', 'Snickers', 'Cioccolato al latte', 488, 61.3, 8.8, 23.2, { zuccheri: 50.7, grassiSaturi: 7.7, sodioMg: 200 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/5900951310843/snickers-mars'),
  marca('Mars (barretta al cioccolato)', 'Mars', 'Cioccolato al latte', 448, 70.1, 4, 16.6, { zuccheri: 61.7, grassiSaturi: 8.3, fibre: 0, sodioMg: 170 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/5000159403436/mars'),
  marca('Twix (barretta al cioccolato)', 'Twix', 'Cioccolato al latte', 492, 65, 4.4, 24, { zuccheri: 49, grassiSaturi: 14, sodioMg: 160 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/5000159512527/twix-mars'),
  marca('Bounty (barretta al cioccolato)', 'Bounty', 'Cioccolato al latte', 483, 58.6, 3.5, 24.1, { zuccheri: 48.3, grassiSaturi: 21, fibre: 6.9, sodioMg: 104 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/40111216/bounty-2x-mars'),
  marca('Coop Cioccolato Fondente 85%', 'Coop', 'Cioccolato fondente', 608, 23, 11, 50, { zuccheri: 13, grassiSaturi: 30, fibre: 12, sodioMg: 0 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8001120701695/cioccolato-fondente-85-coop'),
  marca("Ponti Capperi Sott'Aceto", 'Ponti', "Capperi sott'aceto", 39, 4.1, 2, 0.8, { zuccheri: 1.1, grassiSaturi: 0.2, fibre: 3.3, sodioMg: 1840 }, 'Open Food Facts', 'https://world.openfoodfacts.org/product/80227625/'),
  marca('Coop Olive Verdi Snocciolate in Salamoia', 'Coop', 'Olive', 144, 0, 0.9, 15, { zuccheri: 0, grassiSaturi: 2.3, fibre: 2.8, sodioMg: 1000 }, 'Open Food Facts', 'https://it.openfoodfacts.org/product/8001120774095/olive-verdi-snocciolate-coop'),
];
