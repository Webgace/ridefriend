// Ficheiro: src/services/__tests__/contactRequests.service.test.ts | Função: testes dos pedidos de contacto
const mockRpc = jest.fn();
jest.mock('@services/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

import {
  acceptContactRequest,
  declineContactRequest,
  listContactRequests,
} from '@services/contactRequests.service';

beforeEach(() => mockRpc.mockReset().mockResolvedValue({ data: null, error: null }));

describe('contactRequests.service', () => {
  it('converte as linhas da BD', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ requester_id: 'u2', name: 'Ana', photo_url: null, is_declined: true }],
      error: null,
    });
    await expect(listContactRequests()).resolves.toEqual([
      { requesterId: 'u2', name: 'Ana', photoUrl: null, isDeclined: true },
    ]);
  });

  it('aceita com a relação escolhida', async () => {
    await acceptContactRequest('u2', 'family');
    expect(mockRpc).toHaveBeenCalledWith('accept_contact_request', {
      p_requester_id: 'u2',
      p_group: 'family',
    });
  });

  it('propaga os erros da BD', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'contact_request_not_found' } });
    await expect(listContactRequests()).rejects.toThrow('contact_request_not_found');
    await expect(acceptContactRequest('u2', 'friend')).rejects.toThrow();
    await expect(declineContactRequest('u2')).rejects.toThrow();
  });
});
