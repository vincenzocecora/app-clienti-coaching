import Link from 'next/link';
import Contatti from '../../components/Contatti';
export default function Info() {
  return (
    <div className="pagina-login" style={{ textAlign: 'center' }}>
      <img src="/logo-black.png" alt="Natural Bodybuilding & Fitness" className="login-logo" />
      <div style={{ color: '#fff', fontWeight: 800, letterSpacing: '2px', fontSize: 15, marginTop: 2 }}>VINCENZO CECORA</div>
      <div className="login-titolo">NATURAL BODYBUILDING &amp; FITNESS</div>
      <div className="login-sottotitolo">APP COACHING</div>
      <div style={{ color: 'rgba(255,255,255,.75)', marginTop: 4 }}>Dott. Vincenzo Cecora</div>
      <div className="login-card" style={{ marginTop: 18 }}>
        <h1>INFO</h1>
        <a href="/info/chi-sono" className="btn" style={{ display: 'block', textDecoration: 'none', marginBottom: 12, background: '#fff', color: '#4d0000' }}>Chi sono</a>
        <a href="/info/panoramica-app" className="btn" style={{ display: 'block', textDecoration: 'none', marginBottom: 12, background: '#fff', color: '#4d0000' }}>Panoramica APP</a>
        <img src="/info-vincenzo-bn.jpg" alt="Vincenzo Cecora" style={{ width: '94%', height: 'auto', display: 'block', margin: '4px auto 0', borderRadius: 18, WebkitMaskImage: 'radial-gradient(ellipse at center, #000 82%, transparent 100%)', maskImage: 'radial-gradient(ellipse at center, #000 82%, transparent 100%)' }} />
        <p style={{ margin: '14px 0 0' }}><Link href="/login">Torna ad Home</Link></p>
      </div>
      <div style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
    </div>
  );
}
