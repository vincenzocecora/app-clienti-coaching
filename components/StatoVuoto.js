// Punto 13 (audit 2026-12-23): stati vuoti con UN solo componente
// in tutta l'app, vecchie misure separate eliminate (font 10 in
// classe etichetta, 12 chat, 12,5 Generatore unico, 13 Database/report/
// programmazione precedente, nero HOME). Stessa misura e colore
// ovunque: font 12, grigio di sistema #555, stessa riga e stesso
// margine 4px sopra/sotto. Formula unica per elenco vuoto
// «Nessun/Nessuna + cosa.» («Nessuno.» da solo eliminato); ricerca
// senza risultati «Nessun + cosa + trovato.»; l'indicazione utile
// resta solo dove si puo agire, con lo stesso stile unico.
// Unica variante dichiarata: `suScuro` per il riquadro TARGET MACRO
// bordeaux, dove il grigio #555 sarebbe illeggibile: stesso font e
// margine, testo bianco di sistema.
export const stileStatoVuoto = {
  fontSize: 12,
  color: '#555',
  lineHeight: 1.35,
  margin: '4px 0',
};

export default function StatoVuoto({ suScuro = false, style, children }) {
  return (
    <p className={suScuro ? 'stato-vuoto stato-vuoto-scuro' : 'stato-vuoto'} style={{ ...stileStatoVuoto, ...(suScuro ? { color: '#fff' } : null), ...style }}>
      {children}
    </p>
  );
}
