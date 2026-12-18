import { supabase } from './supabase.js';
import { creaGestioneSessioneApi } from './sessione-api-core.js';

const gestionePredefinita = creaGestioneSessioneApi({ auth: supabase.auth });

export const sessioneApi = gestionePredefinita.sessioneApi;
export const fetchAutenticata = gestionePredefinita.fetchAutenticata;
export const preparaLogoutSessioneApi = gestionePredefinita.preparaLogoutSessioneApi;
export const riprendiSessioneApi = gestionePredefinita.riprendiSessioneApi;
