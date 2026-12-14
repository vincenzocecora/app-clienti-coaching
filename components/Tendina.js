export default function Tendina({ aperto, children, style }) {
  return (
    <div className={`tendina-griglia${aperto ? ' aperta' : ''}`} style={style} aria-hidden={!aperto}>
      <div className="tendina-interno">{children}</div>
    </div>
  );
}
