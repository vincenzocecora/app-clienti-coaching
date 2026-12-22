// Gradiente bordeaux unico dell'app: il valore è definito una sola
// volta in app/globals.css (:root, --gradiente-bordeaux) e usato in
// CSS con var(--gradiente-bordeaux). Qui c'è solo il riferimento per
// gli stili inline JS, così il valore non si ripete nei componenti.
export const GRADIENTE_BORDEAUX = 'var(--gradiente-bordeaux)';
