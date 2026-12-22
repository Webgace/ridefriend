// Ficheiro: scripts/build-legal.mjs | Função: gera as páginas legais e o SQL a partir de legal/*.md
// Uso: node scripts/build-legal.mjs          (escreve os ficheiros)
//      node scripts/build-legal.mjs --check  (falha se estiverem desactualizados)
// Depois de lançar, os textos editam-se na área de administração; legal/*.md é o texto de reserva.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONTACTS } from '../site/config.js';
import { escapeHtml, renderMarkdown } from '../site/markdown.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://webgace.github.io/ridefriend/';
const DATE = { iso: '2026-12-22', pt: '22 de dezembro de 2026', en: '22 December 2026' };
const PAGES = [
  { name: 'privacy', dir: 'privacidade', pt: 'Política de Privacidade', en: 'Privacy Policy' },
  { name: 'terms', dir: 'termos', pt: 'Termos de Utilização', en: 'Terms of Use' },
  { name: 'support', dir: 'apoio', pt: 'Apoio', en: 'Support' },
];

const read = (path) => readFile(join(ROOT, path), 'utf8');

function shell({ title, root, key, body }) {
  return `<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · RideFriend</title>
<link rel="stylesheet" href="${root}style.css">
</head>
<body${key ? ` data-key="${key}"` : ''}>
<header>
<a href="${root}">RideFriend</a>
<nav class="langs" aria-label="Língua / Language"></nav>
</header>
<main>
${body}
</main>
<footer>© 2026 TIIBS, Lda. RideFriend.</footer>
<script type="module" src="${root}site.js"></script>
</body>
</html>
`;
}

function article(lang, title, markdown) {
  const label = lang === 'pt' ? 'Última actualização' : 'Last updated';
  return `<article lang="${lang}" data-lang="${lang}">
<h1>${title}</h1>
<p class="date">${label}: <time datetime="${DATE.iso}">${DATE[lang]}</time></p>
<div data-body>
${renderMarkdown(markdown, DEFAULT_CONTACTS, lang)}
</div>
<template>${escapeHtml(markdown)}</template>
</article>`;
}

const links = (lang) =>
  [...PAGES, { dir: 'eliminar-conta', pt: 'Eliminar conta', en: 'Delete account' }]
    .map((p) => `<li><a href="${p.dir}/?lang=${lang}">${p[lang]}</a></li>`)
    .join('');

const files = new Map();
const rows = [];
for (const page of PAGES) {
  const pt = (await read(`legal/${page.name}.pt.md`)).trim();
  const en = (await read(`legal/${page.name}.en.md`)).trim();
  const key = `legal.${page.name}`;
  const body = `${article('pt', page.pt, pt)}\n${article('en', page.en, en)}`;
  files.set(`site/${page.dir}/index.html`, shell({ title: page.pt, root: '../', key, body }));
  for (const [locale, text] of [['pt', pt], ['en', en]]) {
    if (text.includes('$legal$')) throw new Error(`${key}: o texto não pode conter $legal$`);
    rows.push(`  ('${key}', '${locale}', $legal$${text}$legal$)`);
  }
}

files.set(
  'site/index.html',
  shell({
    title: 'RideFriend',
    root: './',
    body: `<article lang="pt" data-lang="pt">
<h1>Boleia entre conhecidos</h1>
<p>A RideFriend ajuda-te a combinar boleias com a família, amigos, colegas e vizinhos.</p>
<ul class="links">${links('pt')}</ul>
</article>
<article lang="en" data-lang="en">
<h1>Rides between people who know each other</h1>
<p>RideFriend helps you arrange rides with family, friends, colleagues and neighbours.</p>
<ul class="links">${links('en')}</ul>
</article>`,
  }),
);

files.set(
  'ridefriend/supabase_migration_legal_content.sql',
  `-- ============================================================
-- Migração: textos de privacidade, termos e apoio + contactos e links públicos
-- ============================================================
-- GERADO por scripts/build-legal.mjs a partir de legal/*.md. Não editar à mão.
-- Correr DEPOIS de supabase_migration_app_content.sql. Idempotente:
-- nunca substitui um texto, contacto ou link que o admin já tenha guardado.

BEGIN;

INSERT INTO public.app_content (key, locale, value) VALUES
${rows.join(',\n')}
ON CONFLICT (key, locale) DO NOTHING;

INSERT INTO public.app_config (key, value) VALUES
  ('support_email',      '${DEFAULT_CONTACTS.support_email}'),
  ('privacy_email',      '${DEFAULT_CONTACTS.privacy_email}'),
  ('website_url',        '${SITE_URL}'),
  ('privacy_url',        '${SITE_URL}privacidade/'),
  ('terms_url',          '${SITE_URL}termos/'),
  ('support_url',        '${SITE_URL}apoio/'),
  ('delete_account_url', '${SITE_URL}eliminar-conta/')
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value
  WHERE public.app_config.value IS NULL OR btrim(public.app_config.value) = '';

COMMIT;
`,
);

const check = process.argv.includes('--check');
let stale = 0;
for (const [path, content] of files) {
  if (check) {
    const current = await read(path).catch(() => '');
    if (current !== content) {
      console.error(`Desactualizado: ${path}`);
      stale += 1;
    }
  } else {
    await mkdir(dirname(join(ROOT, path)), { recursive: true });
    await writeFile(join(ROOT, path), content);
    console.log(path);
  }
}
if (stale) {
  console.error('Corre: node scripts/build-legal.mjs');
  process.exit(1);
}
