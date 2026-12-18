import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';

// POST /api/coach/messaggio { clienteId, testo }
// Salva il messaggio coach in chat e invia il banner push ai dispositivi
// del cliente che hanno attivato la campanella. Se la push fallisce o
// non è configurata, il messaggio resta comunque in chat (non letto).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Client coach autenticato prima, admin come ripiego: le policy coach
// coprono profiles/messaggi/push_subscriptions e non dipendono dai
// GRANT di tabella del service_role (vedi lib/api-auth.js).
async function conRipiegoAdmin(utente, admin, operazione) {
  const primo = await operazione(utente);
  if (!primo.error || !admin) return primo;
  return operazione(admin);
}

export async function POST(req) {
  const { admin, utente, errore } = await utenteAutorizzato(req, { ruoli: ['coach'], stati: ['approved'] });
  if (errore) return errore;

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const clienteId = String(body?.clienteId || '');
  const testo = String(body?.testo || '').trim();
  if (!UUID.test(clienteId) || !testo || testo.length > 4000) {
    return NextResponse.json({ errore: 'Messaggio non valido.' }, { status: 400 });
  }

  const { data: cliente } = await conRipiegoAdmin(utente, admin, (client) => client
    .from('profiles')
    .select('id, ruolo, stato')
    .eq('id', clienteId)
    .maybeSingle());
  if (!cliente || cliente.ruolo !== 'cliente' || String(cliente.stato || '').startsWith('trashed')) {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }

  const { data: messaggio, error } = await conRipiegoAdmin(utente, admin, (client) => client
    .from('messaggi')
    .insert({ cliente_id: clienteId, autore: 'coach', testo, letto: false, tipo: 'chat' })
    .select('id')
    .single());
  if (error) return NextResponse.json({ errore: error.message }, { status: 500 });

  const push = cliente.stato !== 'approved'
    ? { inviate: 0, fallite: 0, configurata: false, motivo: 'cliente-non-approvato' }
    : await inviaPushCliente([utente, admin], clienteId, {
      titolo: 'Nuovo messaggio dal coach',
      corpo: testo.length > 140 ? `${testo.slice(0, 137)}…` : testo,
      url: '/cliente',
      tag: `messaggio-${messaggio.id}`,
    });
  if (!push.inviate) {
    // Mai consegna zero silenziosa: motivo nei log e nella risposta,
    // il pannello coach lo mostra pur restando il messaggio in chat.
    console.error('Messaggio coach senza banner push:', push.motivo || 'sconosciuto');
  }
  return NextResponse.json({ ok: true, id: messaggio.id, push });
}
