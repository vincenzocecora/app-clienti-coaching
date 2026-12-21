// Validatore UUID unico per le rotte API (prima copiato in ogni
// rotta): stessa espressione regolare di sempre, versioni 1-5 e
// variante 8/9/a/b. uuidValido accetta qualsiasi valore e lo
// converte come facevano le rotte (String(valore || '')).
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uuidValido = (valore) => UUID.test(String(valore || ''));
