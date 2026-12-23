import './globals.css';
import AuthKeeper from '../components/AuthKeeper';
import PullRefresh from '../components/PullRefresh';
import FooterContatti from '../components/FooterContatti';
import TransizionePagina from '../components/TransizionePagina';
import Offline from '../components/Offline';
import AvvisiFissi from '../components/AvvisiFissi';
import BarreBloccateTastiera from '../components/BarreBloccateTastiera';
import { TimerAllenamentoPopup } from '../components/TimerAllenamento';

export const metadata = {
  title: 'VINCENZO CECORA APP COACHING',
  description: 'Programmazioni, check e schede dei clienti di Vincenzo Cecora.',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-touch-icon.png', shortcut: '/favicon.ico' },
  appleWebApp: { capable: true, title: 'VINCENZO CECORA APP COACHING', statusBarStyle: 'black-translucent' },
  // Niente rilevamento automatico iOS: data/ora in chat (promemoria
  // check) restano testo bordeaux, mai link blu. I link espliciti
  // dei contatti non sono toccati.
  other: { 'format-detection': 'telephone=no, date=no, address=no, email=no' },
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#4d0000', viewportFit: 'cover', interactiveWidget: 'resizes-content' };

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>
        <AuthKeeper />
        <PullRefresh />
        <TransizionePagina />
        <Offline />
        <BarreBloccateTastiera />
        <AvvisiFissi />
        <TimerAllenamentoPopup />
        <div className="striscia-superiore no-stampa" aria-hidden="true" />
        <span className="bordeaux-scroll-pagina no-stampa" aria-hidden="true" />
        <main className="container">{children}</main>
        <FooterContatti />
      </body>
    </html>
  );
}
