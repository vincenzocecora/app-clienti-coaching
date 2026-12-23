// Gradienti unici dell'app: i valori sono definiti una sola volta
// in app/globals.css (:root) e usati in CSS con var(--gradiente-*).
// Qui ci sono solo i riferimenti per gli stili inline JS (sempre
// come backgroundImage, mai background shorthand che azzera
// background-size), così i valori non si ripetono nei componenti.
export const GRADIENTE_BORDEAUX = 'var(--gradiente-bordeaux)';
export const GRADIENTE_BORDEAUX_VERTICALE = 'var(--gradiente-bordeaux-verticale)';
export const GRADIENTE_ARGENTO = 'var(--gradiente-argento)';
export const GRADIENTE_TESTO = 'var(--gradiente-testo)';
export const GRADIENTE_TESTO_TITOLI = 'var(--gradiente-testo-titoli)';
