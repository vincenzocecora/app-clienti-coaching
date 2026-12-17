// Ricordiamo sul dispositivo soltanto l'ultima email usata, per
// precompilare il login. La password non viene mai salvata dall'app:
// può conservarla solo il gestore password del browser (iCloud/Google).
const CHIAVE_EMAIL_RICORDATA = 'email-login-ricordata';

export function leggiEmailRicordata() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(CHIAVE_EMAIL_RICORDATA) || '';
  } catch {
    return '';
  }
}

export function ricordaEmail(email) {
  if (typeof window === 'undefined') return;
  const emailPulita = String(email || '').trim().toLowerCase();
  try {
    if (emailPulita) window.localStorage.setItem(CHIAVE_EMAIL_RICORDATA, emailPulita);
    else window.localStorage.removeItem(CHIAVE_EMAIL_RICORDATA);
  } catch { /* storage non accessibile: login invariato */ }
}
