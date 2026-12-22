// Ficheiro: site/markdown.js | Função: Markdown simples → HTML seguro (usado no browser e no gerador)
// Suporta: ## títulos, listas com "- ", **negrito**, [texto](link), {{support_email}} e {{privacy_email}}.
// Tudo o resto é escapado: o texto vem da área de administração e nunca é tratado como HTML.

const MISSING = {
  pt: { support_email: 'email de apoio', privacy_email: 'email de privacidade' },
  en: { support_email: 'support email', privacy_email: 'privacy email' },
};

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function isEmail(value) {
  return typeof value === 'string' && /^[^\s@<>"&?]+@[^\s@<>"&?]+\.[^\s@<>"&?]+$/.test(value.trim());
}

function isSafeUrl(url) {
  return /^(https:\/\/|mailto:|\.\.?\/|#)/i.test(url);
}

function missingLabel(key, lang) {
  return lang === 'en' ? `[MISSING: ${MISSING.en[key]}]` : `[EM FALTA: ${MISSING.pt[key]}]`;
}

function inline(text, config, lang) {
  const withTokens = text.replace(/\{\{(support_email|privacy_email)\}\}/g, (_, key) => {
    // Sem email de privacidade próprio, usa-se o de apoio.
    const value = [config[key], config.support_email].find(isEmail);
    return value ? `[${value.trim()}](mailto:${value.trim()})` : missingLabel(key, lang);
  });
  return escapeHtml(withTokens)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, url) =>
      isSafeUrl(url) ? `<a href="${url}">${label}</a>` : label,
    )
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(?:EM FALTA|MISSING): [^\]]+\]/g, '<mark>$&</mark>');
}

export function renderMarkdown(markdown, config = {}, lang = 'pt') {
  const html = [];
  let paragraph = [];
  let list = [];
  const flush = () => {
    if (paragraph.length) html.push(`<p>${inline(paragraph.join(' '), config, lang)}</p>`);
    if (list.length) {
      html.push(`<ul>${list.map((i) => `<li>${inline(i, config, lang)}</li>`).join('')}</ul>`);
    }
    paragraph = [];
    list = [];
  };
  for (const raw of String(markdown).split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const item = /^[-*]\s+(.+)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      const tag = heading[1].length === 3 ? 'h3' : 'h2';
      html.push(`<${tag}>${inline(heading[2], config, lang)}</${tag}>`);
    } else if (item) {
      if (paragraph.length) flush();
      list.push(item[1]);
    } else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return html.join('\n');
}
