import './globals.css';
import AuthKeeper from '../components/AuthKeeper';
import PullRefresh from '../components/PullRefresh';
import Contatti from '../components/Contatti';
import TransizionePagina from '../components/TransizionePagina';
import Offline from '../components/Offline';

export const metadata = {
  title: 'Vincenzo Cecora app coaching',
  description: 'Programmazioni, check e schede dei clienti di Vincenzo Cecora.',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-touch-icon.png', shortcut: '/favicon.ico' },
  appleWebApp: { capable: true, title: 'Vincenzo Cecora app coaching', statusBarStyle: 'black-translucent' },
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#4d0000', viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>
        <AuthKeeper />
        <PullRefresh />
        <TransizionePagina />
        <header className="header no-stampa">
          <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" />
          <Offline />
        </header>
        <main className="container">{children}</main>
        <footer className="container no-stampa">
          <Contatti />
        </footer>
      </body>
    </html>
  );
}
