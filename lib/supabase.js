import { createClient } from '@supabase/supabase-js';

// Client browser (chiavi pubbliche). Se le variabili mancano, l'app mostra
// un messaggio esplicativo invece di rompersi in build.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

export const supabaseConfigured = Boolean(url && key);

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder');
