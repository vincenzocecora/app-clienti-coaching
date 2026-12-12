import './globals.css';
import AuthKeeper from '../components/AuthKeeper';
import PullRefresh from '../components/PullRefresh';

export const metadata = {
  title: 'App Clienti Coaching — Natural Bodybuilding & Fitness',
  description: 'Programmazioni, check e schede dei clienti di Vincenzo Cecora.',
  manifest: '/manifest.webmanifest',
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#4d0000' };

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>
        <AuthKeeper />
        <PullRefresh />
        <header className="header no-stampa">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
          <div>
            <div className="titolo">NATURAL BODYBUILDING &amp; FITNESS</div>
            <div className="etichetta">App Clienti Coaching — Dott. Vincenzo Cecora · Via Adriano 3, Pozzuoli · Tel. 346 82 72 627 · Instagram @vincech_92</div>
          </div>
        </header>
        <main className="container">{children}</main>
        <footer className="container no-stampa" style={{ fontSize: 12, color: '#666' }}>
          Natural Bodybuilding &amp; Fitness — App Clienti Coaching. I dati di peso, misure e BIA sono dati sanitari: non condividerli con altri.
        </footer>
      </body>
    </html>
  );
}
