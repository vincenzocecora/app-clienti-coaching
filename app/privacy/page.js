import Contatti from '../../components/Contatti';
import { TELEFONO_COACH } from '../../lib/contatti';
import TastoIndietro from '../../components/TastoIndietro';

export default function Privacy() {
  return (
    <div className="pagina-login pagina-privacy">
      <div style={{ textAlign: 'center' }}>
        <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" className="login-logo" />
        <div className="testo-sfumato-login testo-sfumato-login-centrato" style={{ fontWeight: 800, letterSpacing: '2px', fontSize: 15, textAlign: 'center', marginTop: 2 }}>VINCENZO CECORA</div>
        <div className="login-titolo testo-sfumato-login testo-sfumato-login-centrato">NATURAL BODYBUILDING &amp; FITNESS</div>
        <div className="login-sottotitolo testo-sfumato-login testo-sfumato-login-centrato">APP COACHING</div>
        <div className="login-dettagli testo-sfumato-login testo-sfumato-login-centrato">Dott. Vincenzo Cecora</div>
      </div>
      <div className="login-card">
      <h1>Informativa privacy — bozza da far revisionare</h1>
      <p><strong>Questa è una bozza tecnica, non un testo legale.</strong> Prima del lancio i testi devono essere revisionati da un professionista, come previsto dalla specifica Fase 0.</p>
      <p><strong>Titolare del trattamento:</strong> Vincenzo Cecora — Natural Bodybuilding &amp; Fitness. Tel./WhatsApp {TELEFONO_COACH}.</p>
      <h2>Quali dati trattiamo</h2>
      <p>Nome, email, password (solo in forma protetta, mai in chiaro), peso, altezza, data di nascita, circonferenze, pliche, valori BIA, kcal e macronutrienti, programmi di allenamento e check inviati (peso e note). Peso, misure, pliche e BIA sono dati relativi alla salute (art. 9 GDPR). Se attivi la campanella delle notifiche, conserviamo anche l’identificativo tecnico del dispositivo (subscription push) per inviarti avvisi dei nuovi messaggi del coach, il promemoria del check e il promemoria settimanale del peso; il coach può ricevere avvisi quando invii messaggi, peso o feedback macro e quando un nuovo cliente chiede l’approvazione e quando un check è tra 20 minuti. Puoi disattivare le notifiche in qualsiasi momento dalla campanella in home.</p>
      <h2>Perché li trattiamo</h2>
      <p>Solo per fornirti il servizio di coaching online: preparare la tua programmazione, seguirne i progressi con i check e comunicarti con te. Base giuridica: contratto di consulenza e consenso esplicito separato per i dati sanitari.</p>
      <h2>Dove stanno i dati</h2>
      <p>Su Supabase (database PostgreSQL in Unione Europea, Francoforte) e su Vercel (hosting). I dati non vengono venduti né ceduti a terzi per pubblicità.</p>
      <h2>I tuoi diritti</h2>
      <p>Puoi chiedere in qualsiasi momento accesso, rettifica, cancellazione e portabilità dei tuoi dati, e revocare il consenso, scrivendo al coach. La cancellazione dell’account è possibile su richiesta.</p>
      <h2>Conservazione</h2>
      <p>I dati sono conservati solo per la durata del rapporto di coaching e cancellati su richiesta o alla fine del rapporto, salvo obblighi di legge.</p>
      <p style={{ textAlign: 'center', marginTop: 32, marginBottom: 12 }}><TastoIndietro variante="shell" href="/registrati" testo="‹ Torna a Registrati" /></p>
      </div>
      <div className="contatti-propri" style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
    </div>
  );
}
