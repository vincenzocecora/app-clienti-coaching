import './globals.css';
import AuthKeeper from '../components/AuthKeeper';
import PullRefresh from '../components/PullRefresh';
import Contatti from '../components/Contatti';
import TransizionePagina from '../components/TransizionePagina';

export const metadata = {
  title: 'App Clienti Coaching — Natural Bodybuilding & Fitness',
  description: 'Programmazioni, check e schede dei clienti di Vincenzo Cecora.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-512.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Vincenzo Cecora Coach', statusBarStyle: 'default' },
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#4d0000' };

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>
        <AuthKeeper />
        <PullRefresh />
        <TransizionePagina />
        <header className="header no-stampa">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
        </header>
        <main className="container">{children}</main>
        <footer className="container no-stampa">
          <Contatti />
        </footer>
      </body>
    </html>
  );
}
