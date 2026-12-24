import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../../lib/api-auth';
import { uuidValido } from '../../../../../lib/uuid';

// POST /api/coach/home-cliente/peso { clienteId, peso, id }
// Peso inserito dal coach nella HOME del cliente (casetta nel
// pannello): la RLS consente l'inserimento check solo al cliente
// proprietario, quindi qui il coach autenticato viene verificato e
// la scrittura avviene con il client admin. Il peso nasce già letto:
// lo ha inserito il coach, non deve generare novità o banner a lui
// stesso. Id stabile dal browser: una riprova non duplica il peso.
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['coach'], stati: ['approved'],
  });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const clienteId = String(body?.clienteId || '');
  const id = String(body?.id || '');
  const peso = Number(body?.peso);
  if (!uuidValido(clienteId) || !uuidValido(id)
    || !Number.isFinite(peso) || peso < 30 || peso > 201) {
    return NextResponse.json({ errore: 'Peso non valido.' }, { status: 400 });
  }

  const { data: cliente, error: errCliente } = await admin
    .from('profiles')
    .select('id, ruolo, stato')
    .eq('id', clienteId)
    .maybeSingle();
  if (errCliente) {
    console.error('Peso HOME cliente, verifica cliente:', errCliente.code || '');
    return NextResponse.json({ errore: 'Verifica cliente non riuscita. Riprova.' }, { status: 503 });
  }
  if (!cliente || cliente.ruolo !== 'cliente' || cliente.stato !== 'approved') {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }

  const { data: esistente, error: errEsistente } = await admin
    .from('checks')
    .select('id, cliente_id, peso')
    .eq('id', id)
    .maybeSingle();
  if (errEsistente) {
    console.error('Peso HOME cliente, verifica duplicato:', errEsistente.code || '');
    return NextResponse.json({ errore: 'Peso non salvato. Riprova.' }, { status: 503 });
  }
  if (esistente) {
    if (esistente.cliente_id !== clienteId || Number(esistente.peso) !== peso) {
      return NextResponse.json({ errore: 'Peso già usato per un altro invio.' }, { status: 409 });
    }
    return NextResponse.json({ ok: true, id, duplicato: true });
  }

  const { error } = await admin.from('checks').insert({
    id,
    cliente_id: clienteId,
    peso,
    note: null,
    letto: true,
  });
  if (error) {
    if (error.code === '23505') return NextResponse.json({ ok: true, id, duplicato: true });
    console.error('Peso HOME cliente, inserimento:', error.code || '');
    return NextResponse.json({ errore: 'Peso non salvato. Riprova.' }, { status: 503 });
  }
  return NextResponse.json({ ok: true, id });
}
