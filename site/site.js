// Ficheiro: site/site.js | Função: língua (PT/EN) e conteúdo editado pelo admin nas páginas públicas
// Cada página já traz o texto no HTML. Se o Supabase não responder, fica esse texto.
import { DEFAULT_CONTACTS, SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { isEmail, renderMarkdown } from './markdown.js';

const LANGS = ['pt', 'en'];
const articles = [...document.querySelectorAll('article[data-lang]')];

function initialLang() {
  const asked = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(asked)) return asked;
  return (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

function showLang(lang) {
  for (const a of articles) a.hidden = a.dataset.lang !== lang;
  document.documentElement.lang = lang;
  const title = articles.find((a) => a.dataset.lang === lang)?.querySelector('h1')?.textContent;
  if (title) document.title = `${title} · RideFriend`;
  for (const b of document.querySelectorAll('.langs button')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  }
}

function buildSwitch() {
  const nav = document.querySelector('.langs');
  if (!nav || articles.length < 2) return;
  for (const lang of LANGS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.lang = lang;
    button.lang = lang;
    button.textContent = lang === 'pt' ? 'Português' : 'English';
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
      showLang(lang);
    });
    nav.append(button);
  }
}

async function read(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const readOrEmpty = (path) => read(path).catch(() => []);

function applyConfig(config) {
  for (const el of document.querySelectorAll('[data-config]')) {
    const value = [config[el.dataset.config], config.support_email].find(isEmail)?.trim();
    if (!value) continue;
    const link = document.createElement('a');
    const subject = el.dataset.subject;
    link.href = `mailto:${value}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
    link.textContent = value;
    el.replaceChildren(link);
  }
}

function applyTexts(rows, config) {
  for (const article of articles) {
    const body = article.querySelector('[data-body]');
    if (!body) continue;
    const { lang } = article.dataset;
    const row = rows.find((r) => r.locale === lang && r.value?.trim());
    const source = row?.value ?? article.querySelector('template')?.content.textContent;
    if (source) body.innerHTML = renderMarkdown(source, config, lang);
    const date = row && new Date(row.updated_at);
    const time = article.querySelector('time');
    if (time && date && !Number.isNaN(date.getTime())) {
      time.dateTime = date.toISOString().slice(0, 10);
      time.textContent = date.toLocaleDateString(lang === 'pt' ? 'pt-PT' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  }
}

buildSwitch();
showLang(initialLang());

const key = document.body.dataset.key;
const [configRows, textRows] = await Promise.all([
  readOrEmpty('app_config?select=key,value&key=in.(support_email,privacy_email)'),
  key ? readOrEmpty(`app_content?select=locale,value,updated_at&key=eq.${key}`) : [],
]);
const saved = configRows.filter((r) => isEmail(r.value)).map((r) => [r.key, r.value]);
// Um email de apoio definido pelo admin também substitui o de privacidade por defeito.
const config = saved.length ? Object.fromEntries(saved) : DEFAULT_CONTACTS;
applyTexts(textRows, config);
applyConfig(config);
