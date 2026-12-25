import Contatti from '../../components/Contatti';
import TastoIndietro from '../../components/TastoIndietro';
export default function Info() {
  return (
    <div className="pagina-login" style={{ textAlign: 'center' }}>
      <img src="/logo-black.png" alt="Natural Bodybuilding & Fitness" className="login-logo" />
      <div className="testo-sfumato-info" style={{ fontWeight: 800, letterSpacing: '2px', fontSize: 15, marginTop: 2 }}>VINCENZO CECORA</div>
      <div className="login-titolo testo-sfumato-info">NATURAL BODYBUILDING &amp; FITNESS</div>
      <div className="login-sottotitolo testo-sfumato-info">APP COACHING</div>
      <div className="login-dettagli testo-sfumato-info">Dott. Vincenzo Cecora</div>
      <div className="login-card" style={{ marginTop: 18 }}>
        <h1 className="testo-sfumato-info">INFO</h1>
        <a href="/info/chi-sono" className="btn tasto-info-fascio tasto-info-fascio-chi-sono" style={{ display: 'block', textDecoration: 'none', marginBottom: 12, color: '#4d0000' }}><span>Chi sono</span></a>
        <a href="/info/panoramica-app" className="btn tasto-info-fascio tasto-info-fascio-panoramica" style={{ display: 'block', textDecoration: 'none', marginBottom: 12, color: '#4d0000' }}><span>Panoramica APP</span></a>
        <img src="/info-vincenzo-bn.jpg" alt="Vincenzo Cecora" style={{ width: '94%', height: 'auto', display: 'block', margin: '4px auto 0', borderRadius: 18, WebkitMaskImage: 'radial-gradient(ellipse at center, #000 82%, transparent 100%)', maskImage: 'radial-gradient(ellipse at center, #000 82%, transparent 100%)' }} />
        <p style={{ margin: '14px 0 0' }}><TastoIndietro variante="shell" href="/login" testo="‹ Torna ad Home/Accedi" /></p>
      </div>
      <div className="contatti-propri" style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
    </div>
  );
}
