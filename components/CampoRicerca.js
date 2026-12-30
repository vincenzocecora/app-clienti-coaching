'use client';

// Punto 12 — ricerche: UN solo campo in tutta l'app, vecchie
// definizioni separate eliminate (pannello COACH, calendario COACH
// aggiunta/associazione, pasto Generatore unico, Database
// alimenti). Formula unica «Cerca …» (nel calendario, dove il nome
// si può anche scrivere a mano, «Cerca o scrivi nome…»): stessa
// misura ovunque h31, font 13, bordo grigio di sistema #b4b4b4,
// placeholder grigio #888 senza grassetto (regola unica
// .campo-ricerca::placeholder in globals.css). Stesso comportamento:
// risultati mentre si scrive (gestiti da chi usa il campo), al
// tocco seleziona tutto il testo già scritto, × per svuotare e
// rimostrare tutto; nessun tasto cerca e nessun Invio da premere.
// Nel pasto Generatore il barcode sta nello slot sinistro fuori
// dalla barra, dentro a sinistra c'e il timer effimero dei
// recenti (`conIconaSinistra`: solo padding sinistro, barra
// stessa misura) e dentro a destra la lente con +: con
// `conIconaDestra` la × sta a sinistra della lente.
// La × e' il componente unico TastoX variante svuota (Punto 20):
// 15 grigia perche' svuota, non elimina.
import TastoX from './TastoX';
export const stileCampoRicerca = {
  width: '100%',
  minWidth: 0,
  height: 31,
  minHeight: 31,
  maxHeight: 31,
  boxSizing: 'border-box',
  padding: '2px 30px 2px 8px',
  background: '#fff',
  color: '#000',
  border: '1px solid #b4b4b4',
  borderRadius: 6,
  fontSize: 13,
  fontWeight: 400,
  lineHeight: 1,
};

export default function CampoRicerca({
  valore,
  onCambia,
  placeholder,
  ariaLabel,
  conIconaDestra = false,
  conIconaSinistra = false,
  disabilitato = false,
  style,
  children,
}) {
  const selezionaTutto = (e) => {
    const campo = e.currentTarget;
    requestAnimationFrame(() => {
      try {
        campo.select();
        campo.setSelectionRange(0, campo.value.length);
      } catch { /* selezione non disponibile: il campo resta modificabile */ }
    });
  };
  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 0, ...style }}>
      <input
        type="text"
        className="campo-ricerca no-zoom"
        value={valore}
        onChange={(e) => onCambia(e.target.value)}
        onFocus={selezionaTutto}
        onClick={selezionaTutto}
        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoComplete="off"
        disabled={disabilitato}
        style={{
          ...stileCampoRicerca,
          paddingRight: conIconaDestra ? 66 : 30,
          paddingLeft: conIconaSinistra ? 32 : 8,
        }}
      />
      {valore ? (
        <TastoX
          variante="svuota"
          aria-label="Svuota ricerca"
          disabled={disabilitato}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onCambia('')}
          style={{
            position: 'absolute',
            right: conIconaDestra ? 38 : 4,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 24,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
          }}
        />
      ) : null}
      {children}
    </div>
  );
}
