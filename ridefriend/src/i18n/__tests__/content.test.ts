// Ficheiro: src/i18n/__tests__/content.test.ts | Função: textos editáveis pelo admin
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import i18next from 'i18next';
import { buildCatalog, originalText, placeholderProblem } from '@i18n/catalog';
import { applyContentOverrides } from '@i18n/overrides';
import { createResources, NAMESPACES, resources } from '@i18n/resources';

const row = (key: string, locale: string, value: string) => ({ key, locale, value });

async function appIn(lng: string) {
  const i18n = i18next.createInstance();
  await i18n.init({
    resources: createResources(),
    lng,
    fallbackLng: 'pt-AO',
    ns: [...NAMESPACES],
    interpolation: { escapeValue: false },
  });
  return i18n;
}

describe('applyContentOverrides', () => {
  it('troca o texto só na língua editada e repõe o original quando a linha desaparece', async () => {
    const i18n = await appIn('pt-PT');
    applyContentOverrides(i18n, [row('screens:login.title', 'pt', 'Bem-vindo')]);
    expect(i18n.t('screens:login.title')).toBe('Bem-vindo');
    expect(i18n.t('screens:login.body')).toBe(resources['pt-AO'].screens.login.body);

    applyContentOverrides(i18n, []);
    expect(i18n.t('screens:login.title')).toBe(resources['pt-AO'].screens.login.title);
  });

  it('usa a tradução inglesa escrita pelo admin e não a mostra em português', async () => {
    const rows = [row('screens:tabs.home', 'en', 'Home')];
    const en = await appIn('en-NG');
    applyContentOverrides(en, rows);
    expect(en.t('screens:tabs.home')).toBe('Home');
    const pt = await appIn('pt-AO');
    applyContentOverrides(pt, rows);
    expect(pt.t('screens:tabs.home')).toBe('Início');
  });

  it('o Brasil herda as edições em português até ter a sua', async () => {
    const i18n = await appIn('pt-BR');
    const pt = row('screens:tabs.home', 'pt', 'Casa');
    applyContentOverrides(i18n, [pt]);
    expect(i18n.t('screens:tabs.home')).toBe('Casa');
    applyContentOverrides(i18n, [pt, row('screens:tabs.home', 'pt-BR', 'Tela inicial')]);
    expect(i18n.t('screens:tabs.home')).toBe('Tela inicial');
  });

  it('ignora páginas legais e chaves que estragariam um grupo de textos', async () => {
    const i18n = await appIn('pt-PT');
    applyContentOverrides(i18n, [
      row('legal.terms', 'pt', '## Termos'),
      row('screens:login', 'pt', 'x'),
      row('ride:sos_label.x', 'pt', 'x'),
    ]);
    expect(i18n.t('screens:login.title')).toBe('Entrar no RideFriend');
    expect(i18n.t('ride:sos_label')).toBe('SOS');
  });

  it('mantém os valores reais nos textos editados', async () => {
    const i18n = await appIn('pt-PT');
    applyContentOverrides(i18n, [row('screens:rating.with', 'pt', 'viagem com {{name}}')]);
    expect(i18n.t('screens:rating.with', { name: 'Ana' })).toBe('viagem com Ana');
  });
});

describe('catálogo do painel', () => {
  const sources = (function read(dir: string): string {
    return readdirSync(dir, { withFileTypes: true })
      .map((f) => {
        const path = join(dir, f.name);
        if (f.isDirectory()) return /^(i18n|__tests__)$/.test(f.name) ? '' : read(path);
        return /\.tsx?$/.test(f.name) ? readFileSync(path, 'utf8') : '';
      })
      .join('\n');
  })(join(__dirname, '../..'));

  it('só mostra textos que algum ecrã usa', () => {
    // Chaves montadas no código, como t(`rel_${group}`).
    const dynamic = /^(rel_|use_code_|network\.(group|contacts|active)_|ride_item\.status_)/;
    const orphans = buildCatalog()
      .map((e) => e.key.split(':')[1])
      .filter((path) => !dynamic.test(path) && !new RegExp(`['":\`]${path.replace(/\./g, '\\.')}['"\`]`).test(sources));
    expect(orphans).toEqual([]);
  });

  it('todos os textos têm secção e original em português', () => {
    for (const { key, section } of buildCatalog()) {
      expect(section).not.toBe('Outros');
      expect(originalText(key, 'pt')).toBeTruthy();
      expect(key).toMatch(/^[a-z]+[:.][A-Za-z0-9_.]+$/); // CHECK da tabela app_content
    }
  });

  it('todas as chaves screens: usadas no código existem', () => {
    const known = new Set(buildCatalog().map((e) => e.key));
    const used = Array.from(sources.matchAll(/'(screens:[\w.]+)'/g), (m) => m[1]);
    expect(used.filter((k) => !known.has(k))).toEqual([]);
  });

  it('avisa quando faltam ou sobram marcas', () => {
    expect(placeholderProblem('Olá {{name}}', 'Viva {{ name }}!')).toBeNull();
    expect(placeholderProblem('Olá {{name}}', 'Viva!')).toContain('{{name}}');
    expect(placeholderProblem('Olá', 'Olá {{nome}}')).toContain('{{nome}}');
  });
});
