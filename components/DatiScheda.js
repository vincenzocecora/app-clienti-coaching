'use client';

// Sezione Dati unica (2026-12-24): stessa griglia, stessi campi,
// stesse unità fisse e stesso riquadro plicometria in editor,
// visione cliente e pop-up D. Le vecchie presentazioni separate
// sono state eliminate, non affiancate.
import {
  BIA_CAMPI, BIA_CAMPI_CLIENTE, BIA_LABEL, BIA_UNITA, CIRCONFERENZE, CIRCONFERENZE_LABEL,
  PLICHE, PLICHE_LABEL, calcolaBMI, calcolaEta, formattaData,
  jacksonPollock, massaMagraBIA,
} from '../lib/scheda';
import { formattaNumero, formattaNumeroEsatto } from '../lib/numeri-non-negativi';
import TestoScorrevole from './TestoScorrevole';

export const presente = (v) => v !== null && v !== undefined && String(v).trim() !== '';
export const sessoLettera = (sesso) => (sesso === 'Donna' || sesso === 'F' ? 'F' : sesso === 'Uomo' || sesso === 'M' ? 'M' : '—');

// Numero inserito esatto ripulito (Punto 9 B): punto -> virgola,
// zeri finali via, precisione conservata (82,55 resta 82,55).
export function valoreDatiPulito(valore) {
  return presente(valore) ? formattaNumeroEsatto(valore) : '—';
}

export function ValoreConUnita({ valore, unita }) {
  if (!presente(valore) || valore === '—') return <strong>—</strong>;
  return (
    <span className="valore-con-unita">
      <strong>{valore}</strong>
      {unita ? <span className="unita-fissa">{unita}</span> : null}
    </span>
  );
}

export function CampoDatiCliente({ etichetta, valore, unita, interaRiga = false }) {
  return (
    <div className={interaRiga ? 'campo-dati campo-dati-intera-riga' : 'campo-dati'}>
      <span className="etichetta-campo-dati">{etichetta}: </span>
      <ValoreConUnita valore={valore} unita={unita} />
    </div>
  );
}

// Riquadro bordeaux unico editor/cliente/pop-up D: Massa grassa %
// in alto (solo quel numero più grande), masse kg al centro, B.M.I.
// automatico affiancato alla Somma 7 pliche, B.M.I.-range più
// piccolo dei caratteri B.M.I. su unico rigo scorrevole
// TestoScorrevole (nel pop-up D non si ripete).
// Basi dei caratteri in linea a ogni grandezza (align-items baseline).
export function RiquadroPlicometria({ jp, bmi, conRange = true }) {
  if (!jp) return null;
  return (
    <div className="risultato-jp">
      <div className="riga-riquadro-plicometria">
        <span>Massa grassa %: <strong className="numero-massa-grassa-percentuale">{formattaNumero(jp.perc, 1, 1)}</strong> <span className="unita-riquadro">%</span></span>
      </div>
      {jp.fm != null && (
        <div className="riga-riquadro-plicometria">
          <span>Massa grassa: <strong>{formattaNumero(jp.fm, 1, 1)}</strong> <span className="unita-riquadro">kg</span></span>
          <span aria-hidden="true">·</span>
          <span>Massa magra: <strong>{formattaNumero(jp.ffm, 1, 1)}</strong> <span className="unita-riquadro">kg</span></span>
        </div>
      )}
      <div className="riga-riquadro-plicometria">
        {bmi != null && (
          <>
            <span>B.M.I.: <strong>{formattaNumero(bmi, 1, 1)}</strong></span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>Somma 7 pliche: <strong>{formattaNumero(jp.somma, 1, 1)}</strong> <span className="unita-riquadro">mm</span></span>
      </div>
      {conRange && bmi != null && (
        <TestoScorrevole className="bmi-range">B.M.I.-range: &lt;18,5 sottopeso · 18,5–24,9 normopeso · 25,0–29,9 sovrappeso · 30,0–34,9 obesità I · 35,0–39,9 obesità II · ≥40,0 obesità III</TestoScorrevole>
      )}
    </div>
  );
}

function valoreBIA(dati, chiave) {
  if (chiave === 'lbm') {
    const calcolata = massaMagraBIA(dati.anagrafica?.peso, dati.bia?.fm);
    return calcolata == null ? '—' : formattaNumero(calcolata, 1, 1);
  }
  return valoreDatiPulito(dati.bia?.[chiave]);
}

export function sezioneBIAHaValori(dati) {
  return BIA_CAMPI.some((k) => (k === 'lbm'
    ? massaMagraBIA(dati.anagrafica?.peso, dati.bia?.fm) != null
    : presente(dati.bia?.[k])));
}

// Dati in sola lettura: visione cliente (conRange) e pop-up D
// (senza range, età alla data della programmazione precedente).
// Punto 6 A: sezione con almeno un valore = posti fissi con — per
// i vuoti; sezione tutta vuota = titolo assente.
export default function DatiSchedaCliente({ dati, conRange = true, dataRiferimentoEta, visualizzazioneCliente = false }) {
  const an = dati.anagrafica || {};
  const eta = calcolaEta(an.dataNascita, dataRiferimentoEta);
  const jp = jacksonPollock(dati.pliche || {}, dati.sesso, eta, an.peso);
  const bmi = calcolaBMI(an.peso, an.altezza);
  const anagraficaPiena = presente(an.dataNascita) || eta !== '' || presente(an.altezza)
    || presente(an.peso) || presente(dati.sesso);
  const plicometriaPiena = PLICHE.some((k) => presente(dati.pliche?.[k]));
  const circonferenzePiene = CIRCONFERENZE.some((k) => presente(dati.circonferenze?.[k]));
  const biaPiena = sezioneBIAHaValori(dati);

  return (
    <>
      {anagraficaPiena && (
        <>
          <h3 className="sottotitolo-dati">ANAGRAFICA</h3>
          <div className="griglia-dati">
            <div className="campo-dati campo-dati-data-nascita">
              <span className="etichetta-campo-dati">Data di nascita: </span>
              <strong>{presente(an.dataNascita) ? (formattaData(an.dataNascita) || '—') : '—'}</strong>
            </div>
            <CampoDatiCliente etichetta="Età" valore={eta === '' ? '—' : String(eta)} unita="anni" />
            <CampoDatiCliente etichetta="Altezza" valore={valoreDatiPulito(an.altezza)} unita="cm" />
            <CampoDatiCliente etichetta="Peso" valore={valoreDatiPulito(an.peso)} unita="kg" />
            <CampoDatiCliente etichetta="Sesso" valore={sessoLettera(dati.sesso)} />
          </div>
        </>
      )}
      {plicometriaPiena && (
        <>
          <h3 className="sottotitolo-dati">PLICOMETRIA</h3>
          <div className="griglia-dati">
            {PLICHE.map((k) => (
              <CampoDatiCliente key={k} etichetta={PLICHE_LABEL[k]} valore={valoreDatiPulito(dati.pliche?.[k])} unita="mm" />
            ))}
          </div>
          <RiquadroPlicometria jp={jp} bmi={bmi} conRange={conRange} />
        </>
      )}
      {circonferenzePiene && (
        <>
          <h3 className="sottotitolo-dati">CIRCONFERENZE</h3>
          <div className="griglia-dati">
            {CIRCONFERENZE.map((k) => (
              <CampoDatiCliente key={k} etichetta={CIRCONFERENZE_LABEL[k]} valore={valoreDatiPulito(dati.circonferenze?.[k])} unita="cm" />
            ))}
          </div>
        </>
      )}
      {biaPiena && (
        <>
          <h3 className="sottotitolo-dati">BIA</h3>
          <div className="griglia-dati">
            {(visualizzazioneCliente ? BIA_CAMPI_CLIENTE : BIA_CAMPI).map((k) => (
              <CampoDatiCliente
                key={k}
                etichetta={BIA_LABEL[k]}
                valore={valoreBIA(dati, k)}
                unita={BIA_UNITA[k]}
                interaRiga={k === 'bmr'}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function datiClienteVuoti(dati) {
  const an = dati.anagrafica || {};
  return !presente(an.dataNascita) && calcolaEta(an.dataNascita) === ''
    && !presente(an.altezza) && !presente(an.peso) && !presente(dati.sesso)
    && !PLICHE.some((k) => presente(dati.pliche?.[k]))
    && !CIRCONFERENZE.some((k) => presente(dati.circonferenze?.[k]))
    && !sezioneBIAHaValori(dati);
}
