// Punto 7 — salvataggi: una sola regola secondo il tipo.
// Modifiche continue (editor coach, scheda cliente,
// Alimentazione): autosave unico 500 ms dopo l'ultima modifica,
// autosave silenzioso, nessuna scritta Salvataggio/Salvato. Il tasto
// Salva dell'editor resta e salva subito con la stessa funzione.
// Azioni singole (calendario, promemoria, pannello, chat, peso):
// immediate al tocco con avviso fisso di conferma/errore.
// Generatore: eccezione dichiarata, resta manuale (la
// destinazione la sceglie Vincenzo) con avviso dopo il tocco.
// Errori veri: avviso fisso rosso, separato dall'offline.
// Punto 17: tre segnali, tre compiti — pastiglia rete nella pila
// avvisi, avviso salvataggio locale una sola volta per periodo
// offline. Nessun avviso «Di nuovo online».
// Refresh e cambio schermata salvano prima, ovunque allo stesso
// modo (lib/refresh-pagina.js + tasti Indietro/Torna).
export const RITARDO_AUTOSAVE_MS = 500;
export const TESTO_OFFLINE_SALVATO_TELEFONO = 'Offline: modifiche salvate sul telefono. Si sincronizzano al ritorno della rete.';
export const TESTO_OFFLINE_PESO_TELEFONO = 'Offline: peso salvato sul telefono. Si sincronizza al ritorno della rete.';
export const TESTO_OFFLINE_MESSAGGIO_TELEFONO = 'Offline: messaggio salvato sul telefono. Si sincronizza al ritorno della rete.';
export const TESTO_MEMORIA_TELEFONO_PIENA = 'Memoria del telefono piena: la modifica non è stata salvata sul telefono. Libera spazio e riprova.';
export const TESTO_QUARANTENA_CODA_OFFLINE = 'Una modifica offline non è stata accettata dal server ed è stata messa da parte. Le altre modifiche continuano a sincronizzarsi.';
