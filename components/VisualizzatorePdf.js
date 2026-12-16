import Link from 'next/link';
export default function VisualizzatorePdf({ titolo, pdf }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#4d0000' }}>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, position: 'relative', zIndex: 2 }}>
        <Link href="/info" aria-label="Indietro" style={{ position: 'fixed', left: 12, top: 10, zIndex: 80, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: '#4d0000', borderRadius: 8, fontSize: 24, fontWeight: 800, textDecoration: 'none' }}>&lt;</Link>
        {titolo}
      </div>
      <iframe src={pdf} title={titolo} style={{ width: '100%', height: 'calc(100% - 56px)', border: 0, background: '#fff' }} />
    </div>
  );
}
