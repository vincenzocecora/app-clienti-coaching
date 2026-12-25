import Link from 'next/link';

// Punto 9 — tasto indietro unico: il nome dice la destinazione.
// Una sola definizione (nome, misura, varianti); le vecchie
// definizioni separate nelle schermate sono eliminate.
// Destinazioni, rotella indietro (data-indietro="1") e
// salvataggio prima di uscire restano invariati.
//
// Varianti:
//   shell  — shell pubblica sottolineata (INFO, Registrati,
//            Privacy): «‹ Torna ad Accedi» / «‹ Torna a
//            Registrati», mai «Home» se la HOME non è vera.
//   barra  — barre bordeaux «‹ Indietro» (sezioni scheda,
//            Alimentazione, Andamento peso, overlay): un
//            livello indietro, testo unico.
//   menu   — MENÙ scheda: «← TORNA AD HOME», destinazione
//            HOME vera, grafica approvata invariata.
//   editor — editor coach e scheda nel Cestino: semplice «<»
//            quadrato con angolo aperto, destinazione nel
//            nome accessibile. Nessuna scritta COACH qui:
//            sta solo nel pannello coach.
//   slide  — slide INFO Chi sono/Panoramica APP: simbolo ‹
//            approvato con la parola «Indietro» accanto.
const STILE_BARRA = { background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 };
const STILE_MENU = { background: 'transparent', height: 30, minHeight: 30, padding: '4px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', position: 'relative', zIndex: 1 };
const STILE_SLIDE = { position: 'absolute', left: 12, top: 9, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: 'transparent', color: '#fff', border: '1px solid #fff', borderRadius: 'var(--radius-tasto)', padding: '0 10px', fontSize: 14, fontWeight: 800, textDecoration: 'none' };

export default function TastoIndietro({ variante = 'barra', href, onClick, testo }) {
  if (variante === 'shell') {
    return <Link href={href} data-indietro="1" className="torna-shell">{testo}</Link>;
  }
  if (variante === 'slide') {
    return (
      <Link href={href} data-indietro="1" style={STILE_SLIDE}>
        <svg width="16" height="22" viewBox="0 0 16 22" fill="none" aria-hidden="true"><path d="M13 2 L3 11 L13 20" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Indietro
      </Link>
    );
  }
  if (variante === 'menu') {
    return <button type="button" className="btn secondario" style={STILE_MENU} data-indietro="1" onClick={onClick}>← TORNA AD HOME</button>;
  }
  if (variante === 'editor') {
    return <button type="button" className="btn secondario btn-invertito-coach" data-indietro="1" onClick={onClick} aria-label="Torna al pannello" title="Torna al pannello" style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="16" height="24" viewBox="0 0 20 30" fill="none" aria-hidden="true" style={{ display: 'block' }}><path d="M16 2 L4 15 L16 28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>;
  }
  return <button type="button" data-indietro="1" onClick={onClick} style={STILE_BARRA}>‹ Indietro</button>;
}
