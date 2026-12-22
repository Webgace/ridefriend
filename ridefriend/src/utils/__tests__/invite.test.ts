// Ficheiro: src/utils/__tests__/invite.test.ts | Função: testes do formato do código de convite
import { APP_DOWNLOAD_URL, formatInviteCode, normalizeInviteCode } from '@utils/invite';

describe('invite', () => {
  it('limpa espaços, hífens e minúsculas', () => {
    expect(normalizeInviteCode(' abcd-ef gh ')).toBe('ABCDEFGH');
  });

  it('formata enquanto se escreve', () => {
    expect(formatInviteCode('abcd')).toBe('ABCD');
    expect(formatInviteCode('abcde')).toBe('ABCD-E');
    expect(formatInviteCode('ABCD-EFGHXX')).toBe('ABCD-EFGH');
  });

  it('o link não identifica quem convida', () => {
    expect(APP_DOWNLOAD_URL).not.toContain('referrer');
  });
});
