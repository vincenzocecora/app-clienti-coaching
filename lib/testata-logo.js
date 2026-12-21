// Barra logo globale: assente solo nel MENÙ scheda cliente e nel
// pannello coach. HOME, login, editor scheda e resto dell'app la
// mantengono invariata.
export function mostraBarraLogo(percorso) {
  const path = String(percorso || '');
  if (path === '/coach' || path === '/coach/') return false;
  if (/^\/cliente\/scheda\/[^/]+\/?$/.test(path)) return false;
  return true;
}
