// Ficheiro: src/services/__tests__/inviteCodes.service.test.ts | Função: testes do código de convite
const mockRpc = jest.fn();
jest.mock('@services/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

import { getMyInviteCode, redeemInviteCode } from '@services/inviteCodes.service';

describe('inviteCodes.service', () => {
  it('só troca o código quando pedido', async () => {
    mockRpc.mockResolvedValue({ data: 'ABCDEFGH', error: null });
    await expect(getMyInviteCode()).resolves.toBe('ABCDEFGH');
    expect(mockRpc).toHaveBeenLastCalledWith('get_my_invite_code', { p_renew: false });
    await getMyInviteCode(true);
    expect(mockRpc).toHaveBeenLastCalledWith('get_my_invite_code', { p_renew: true });
  });

  it('devolve o estado e o nome', async () => {
    mockRpc.mockResolvedValue({ data: [{ status: 'requested', name: 'Ana' }], error: null });
    await expect(redeemInviteCode('ABCDEFGH', 'family')).resolves.toEqual({
      status: 'requested',
      name: 'Ana',
    });
  });

  it('propaga erros e respostas vazias', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(getMyInviteCode()).rejects.toThrow('x');
    mockRpc.mockResolvedValue({ data: [], error: null });
    await expect(redeemInviteCode('ABCDEFGH', 'friend')).rejects.toThrow();
  });
});
