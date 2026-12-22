'use client';

import DatabaseAlimenti from './DatabaseAlimenti';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';

// Contenuto unico "Consigli e Database" nella HOME Alimentazione:
// Database alimenti, note generali e alimenti consigliati, uguali
// per tutti i clienti (testi del coach).
export default function ConsigliDatabase({ dati, chiaveCondivisa, onAlimentiPersonalizzati }) {
  const titolo = { margin: 0, background: GRADIENTE_BORDEAUX, color: '#fff', fontWeight: 700, fontSize: 13.5, padding: '8px 11px' };
  const voce = { fontWeight: 800, fontSize: 12.5, color: '#4d0000', margin: '10px 0 4px' };
  const testo = { fontSize: 12.5, lineHeight: 1.45 };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 12, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 11 };
  return (
    <div>
      <DatabaseAlimenti dati={dati} chiaveCondivisa={chiaveCondivisa} onAlimentiPersonalizzati={onAlimentiPersonalizzati} />
      <div style={riquadro}>
        <h2 style={titolo}>NOTE GENERALI E CONSIGLI</h2>
        <div style={corpo}>
        <div style={voce}>CONTEGGIO / SELEZIONE / COTTURA / CONDIMENTO DEGLI ALIMENTI</div>
        <div style={testo}>
          Bisogna bere almeno 3 litri d'acqua al giorno (salvo indicazioni specifiche). Bisogna usare un quantitativo dai 3g ai 5g di sale al giorno (salvo indicazioni specifiche). Quando si selezionano alimenti ricchi di sale limitare maggiormente o eliminare il sale aggiuntivo. Eliminare le fritture e prediligere cotture a vapore, al forno, alla griglia, bollitura. Selezionare e prediligere sempre alimenti ad alta digeribilità. I condimenti come olio, burro o altre fonti di grassi, non vanno mai cotti ma vanno sempre aggiunti a crudo a fine cottura. Evitare prodotti con alte fonti di grassi saturi. Prediligere carni e pesci magri a basso contenuto di grassi animali. Prediligere alimenti con basso indice glicemico.<br />
          È concessa ogni tipo di spezia e sono concessi caffè amari (o dolcificante) e tisane. Sono concesse bevande con denominazione "zero" ma mai sostituirle al target di acqua giornaliera da bere. Utilizza un'app contacalorie* per monitorare la tua giornata e raggiungere kcal e macro stabiliti. Dare priorità ai macro, trovarsi in regola con essi porterà ad un raggiungimento automatico delle kcal. Per il conteggio dei macro è consigliato organizzare nella prima fase della giornata lo schema completo dei pasti giornalieri. Per semplificare l'organizzazione del conteggio è consigliato conteggiare prima tutte le fonti di carboidrati, poi le proteine e come ultimi i grassi. Limitarsi massimo ad un pasto libero a settimana e separarlo da un altro almeno di 7 giorni. Cercare di non saltare mai la colazione. Cercare di distribuire tutto in un minimo di 3 pasti al giorno (salvo eventuali strategie alimentari sotto indicazione).
        </div>
        <div style={voce}>CONSIGLI ALLENAMENTO / STILE DI VITA</div>
        <div style={testo}>
          Cercare di modificare in positivo le proprie abitudini. Andare a letto presto la sera ed organizzare le proprie giornate in anticipo. Non allenarsi mai a stomaco pieno, allenarsi almeno dopo un minimo di 60/80 minuti dall'ultimo pasto. <strong>Allenamento, alimentazione e riposo hanno la stessa importanza, non trascurare mai nessuno dei tre punti.</strong>
        </div>
        <div style={voce}>LE MIGLIORI APP CONTACALORIE GRATUITE*</div>
        <div style={testo}>
          <strong>Fat Secret - Macros - Yazio - Lifesum - MyFitnessPal</strong> <em>(iOS, iPadOS, Android)</em>
        </div>
        </div>
      </div>
      <div style={riquadro}>
        <h2 style={titolo}>MIGLIORI ALIMENTI CONSIGLIATI PER IL RAGGIUNGIMENTO DEI MACRO E DELLE KCAL</h2>
        <div style={corpo}>
        <div style={voce}>FARINACEI / CEREALI / ORTAGGI / LEGUMI</div>
        <div style={testo}>
          Pasta, riso, patate, pane, gallette, farro, quinoa, avena, couscous, cereali, fette biscottate, biscotti, biscotti dell'infanzia, muesli, lenticchie, fagioli, ceci, piselli. <em>Evitare il consumo di zuccheri il più possibile. Selezionare maggiormente fonti di alta digeribilità.</em>
        </div>
        <div style={voce}>CARNE / PESCE / UOVA</div>
        <div style={testo}>
          Petto di pollo/tacchino, hamburger senza aggiunte di pollo/tacchino, tagli magri di carne bianca (maiale, coniglio, ecc.), carne di manzo/vitello/cavallo magra, fesa di tacchino/pollo, prosciutto crudo magro, bresaola, merluzzo, filetti di pesce azzurro, tonno a filetti, salmone a filetti, tonno al naturale, salmone al naturale, sgombro, pesce spada, calamari, polpo, uova sode, albume d'uovo. <em>Limitare la carne rossa ad una volta a settimana, i prodotti in scatola e/o gli insaccati max 2 volte a settimana, consumare porzioni di pesce almeno 3 volte a settimana.</em>
        </div>
        <div style={voce}>FORMAGGI / LATTICINI</div>
        <div style={testo}>
          Yogurt bianco, yogurt magro, yogurt alla frutta, milk pro budino proteico e simili, milk pro drink proteico e simili, yogurt greco, parmigiano/grana, formaggi molli, formaggi freschi, ricotta magra, fior di latte. <em>Evita il consumo di grassi saturi il più possibile.</em>
        </div>
        <div style={voce}>VERDURE</div>
        <div style={testo}>
          Qualsiasi tipo di verdura cruda/cotta. <em>Due porzioni abbondanti al giorno (per un totale giornaliero che parta da 300g ad un massimo di 500g).</em>
        </div>
        <div style={voce}>FRUTTA FRESCA DI STAGIONE</div>
        <div style={testo}>
          Qualsiasi tipo di frutta. <em>Porzione giornaliera di circa 150-200g.</em>
        </div>
        <div style={voce}>OLIO / FRUTTA SECCA</div>
        <div style={testo}>
          Olio d'oliva, olio extravergine d'oliva, olio di semi di lino, mandorle, noci, anacardi, arachidi, pistacchi, nocciole, burro di arachidi/mandole e simili. <em>Inserire come fonte di grassi obbligatoriamente almeno 10g di olio al giorno. Selezionare frutta secca senza aggiunta di sale.</em>
        </div>
        </div>
      </div>
    </div>
  );
}
