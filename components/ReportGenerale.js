'use client';

import { ALIMENTI } from './GeneratoreAlimentare';
import { calcolaReport } from '../lib/nutrienti';
import { GRIGIO_SCURO, RigaNutriente, SezioneAlimentazione } from './alimentazione-ui';


function formattaIso(iso) {
  const [anno, mese, giorno] = String(iso || '').split('-');
  return anno && mese && giorno ? `${giorno}-${mese}-${anno}` : '';
}

const fmt = (v, decimali = 0) => (parseFloat(v) || 0).toLocaleString('it-IT', {
  minimumFractionDigits: decimali,
  maximumFractionDigits: decimali,
});

// Report della giornata selezionata nel diario della Calcolatrice macro:
// ogni data ha il suo report, dai cibi registrati in quella giornata.
// I valori extra (sodio, potassio, fibre, saturi,
// zuccheri, proteine nobili) sono calcolati qui: nella
// ricerca alimenti restano visibili solo K C P G come prima.
export default function ReportGenerale({ dati, dataIso }) {
  const giorno = (dati.diarioAlimentare || {})[dataIso] || {};
  const alimenti = (giorno.pasti || []).flatMap((pasto) => pasto.alimenti || []);
  const personalizzati = dati.alimentiPersonalizzati || [];
  const database = [...ALIMENTI, ...personalizzati];
  const risolvi = (nome) => database.find((a) => a.nome.toLowerCase() === String(nome || '').toLowerCase());
  const r = calcolaReport(alimenti, risolvi);

  const righe = [
    ['Calorie consumate', `${fmt(r.kcal)} kcal`],
    ['Carboidrati', `${fmt(r.c)} g`],
    ['di cui zuccheri', `${fmt(r.zuccheri)} g`, true],
    ['Proteine', `${fmt(r.p)} g`],
    ['di cui nobili', `${fmt(r.proteineNobili)} g`, true],
    ['Grassi', `${fmt(r.g)} g`],
    ['di cui saturi', `${fmt(r.grassiSaturi, 1)} g`, true],
    ['Fibre', `${fmt(r.fibre, 1)} g`],
    ['Sodio', `${fmt(r.sodioMg)} mg`],
    ['Potassio', `${fmt(r.potassioMg)} mg`],
    ['Rapporto carboidrati / grassi', r.rapportoCarbGrassi === null ? '—' : fmt(r.rapportoCarbGrassi, 1)],
    ['Ripartizione macro', `C ${fmt(r.ripartizione.c)}% · P ${fmt(r.ripartizione.p)}% · G ${fmt(r.ripartizione.g)}%`],
  ];

  return (
    <SezioneAlimentazione titolo={`REPORT GENERALE · ${formattaIso(dataIso)}`}>
      <div style={{ padding: 2 }}>
        {!r.alimenti && (
          <div style={{ fontSize: 13, color: GRIGIO_SCURO, marginBottom: 10 }}>
            Nessun alimento inserito in questa giornata nella Calcolatrice macro: il report si aggiorna dai cibi della giornata selezionata.
          </div>
        )}
        {righe.map(([etichetta, valore, sottovoce]) => (
          <RigaNutriente key={etichetta} etichetta={etichetta} valore={valore} sottovoce={!!sottovoce} />
        ))}
        {r.conCrea > 0 && (
          <div style={{ fontSize: 11.5, color: GRIGIO_SCURO, lineHeight: 1.5, marginTop: 10 }}>
            Alimenti generici: fonte CREA – Centro di ricerca Alimenti e Nutrizione,
            Tabelle di Composizione degli Alimenti (alimentinutrizione.it), valori per 100 g.
          </div>
        )}
        {r.conStime > 0 && (
          <div style={{ fontSize: 11.5, color: GRIGIO_SCURO, lineHeight: 1.5, marginTop: 10 }}>
            Valori extra di {r.conStime} {r.conStime === 1 ? 'alimento sono stimati' : 'alimenti sono stimati'} da categoria alimentare: non sono analisi di laboratorio.
            Per alimenti da web/codice a barre si usano i valori disponibili; quelli mancanti restano stimati.
          </div>
        )}
      </div>
    </SezioneAlimentazione>
  );
}
