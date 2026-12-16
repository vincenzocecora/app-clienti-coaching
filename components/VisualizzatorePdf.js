import Link from 'next/link';
export default function VisualizzatorePdf({ titolo, pdf }) {
  return (
    <div style={{ position: 'fixed', inset: 0, top: 103, background: '#4d0000', zIndex: 40 }}>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, position: 'relative' }}>
        <Link href="/info" aria-label="Indietro" style={{ position: 'absolute', left: 12, top: 9, zIndex: 90, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: '#4d0000', borderRadius: 8, fontSize: 24, fontWeight: 800, textDecoration: 'none' }}>&lt;</Link>
        {titolo}
      </div>
      <iframe src={pdf} title={titolo} style={{ width: '100%', height: 'calc(100% - 56px)', border: 0, background: '#fff', display: 'block' }} />
    </div>
  );
}
