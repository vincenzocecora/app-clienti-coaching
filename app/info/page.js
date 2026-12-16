import Link from 'next/link';
import Contatti from '../../components/Contatti';
export default function Info() {
  return (
    <div className="pagina-login" style={{ textAlign: 'center' }}>
      <img src="/logo-black.png" alt="Natural Bodybuilding & Fitness" className="login-logo" />
      <div style={{ color: '#fff', fontWeight: 800, letterSpacing: '2px', fontSize: 15, marginTop: 2 }}>VINCENZO CECORA</div>
      <div className="login-titolo">NATURAL BODYBUILDING &amp; FITNESS</div>
      <div className="login-sottotitolo">Vincenzo Cecora app coaching</div>
      <div className="login-card" style={{ marginTop: 18 }}>
        <h1>INFO</h1>
        <a href="/coaching-online-vincenzo-cecora.pdf" className="btn" style={{ display: 'block', textDecoration: 'none', marginBottom: 12 }}>Chi sono</a>
        <a href="/Vincenzo-Cecora-app-coaching.pdf" className="btn" style={{ display: 'block', textDecoration: 'none', marginBottom: 12 }}>Panoramica APP</a>
        <p style={{ margin: '14px 0 0' }}><Link href="/login">Torna al login</Link></p>
      </div>
      <div style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
    </div>
  );
}
