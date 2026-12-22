// Ficheiro: site/config.js | Função: ligação pública ao Supabase usada pelas páginas do site
// A chave "anon" é pública por desenho (já vai dentro da app); quem protege os dados é a RLS.
export const SUPABASE_URL = 'https://oshwrofpievzgjohrqxt.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zaHdyb2ZwaWV2emdqb2hycXh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyMjA3NzYsImV4cCI6MjA5Mzc5Njc3Nn0.a6RGDxhmgrEoHlrVJbFCBLZy7N9zlttaFhHABo3LYgE';

// Contactos de reserva: usados enquanto o admin não definir outros em app_config.
export const DEFAULT_CONTACTS = {
  support_email: 'support@konvida.net',
  privacy_email: 'support@konvida.net',
};
