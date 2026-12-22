// Ficheiro: src/config/__tests__/publicLinks.test.ts | Função: testes dos links públicos
import { publicLink } from '@config/publicLinks';

describe('publicLink', () => {
  it('usa o link definido pelo admin', () => {
    expect(publicLink({ terms_url: ' https://exemplo.pt/termos ' }, 'terms_url')).toBe(
      'https://exemplo.pt/termos',
    );
  });

  it.each([undefined, null, '', '  ', 'TBD', 'http://exemplo.pt', 'javascript:alert(1)'])(
    'usa a página publicada quando o valor é %p',
    (value) => {
      expect(publicLink({ privacy_url: value }, 'privacy_url')).toBe(
        'https://webgace.github.io/ridefriend/privacidade/',
      );
    },
  );
});
