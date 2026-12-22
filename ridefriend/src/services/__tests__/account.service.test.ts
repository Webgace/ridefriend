// Ficheiro: src/services/__tests__/account.service.test.ts | Função: testes da eliminação de conta
const mockRpc = jest.fn();
const mockSignOut = jest.fn();
const mockClearAll = jest.fn();
const mockLogout = jest.fn();
const mockClearContact = jest.fn();
const mockStopTracking = jest.fn();

jest.mock('@services/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    auth: { signOut: (...args: unknown[]) => mockSignOut(...args) },
  },
}));
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn(() => ({ clearAll: mockClearAll })),
}));
jest.mock('@services/location.service', () => ({ stopTracking: () => mockStopTracking() }));
jest.mock('@services/realtime.service', () => ({ unsubscribeAll: () => Promise.resolve() }));
jest.mock('@store/authStore', () => ({
  useAuthStore: { getState: () => ({ logout: mockLogout }) },
}));
jest.mock('@store/emergencyContactStore', () => ({
  useEmergencyContactStore: { getState: () => ({ clearContact: mockClearContact }) },
}));

import { deleteAccount } from '@services/account.service';

describe('deleteAccount', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStopTracking.mockResolvedValue(undefined);
    mockSignOut.mockResolvedValue({ error: null });
  });

  it('apaga na BD e depois limpa o telemóvel e a sessão', async () => {
    mockRpc.mockResolvedValue({ error: null });
    await deleteAccount();
    expect(mockRpc).toHaveBeenCalledWith('delete_my_account');
    expect(mockClearAll).toHaveBeenCalled();
    expect(mockClearContact).toHaveBeenCalled();
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('se a BD falhar, lança e não toca na sessão nem no telemóvel', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'sem rede' } });
    await expect(deleteAccount()).rejects.toThrow('sem rede');
    expect(mockStopTracking).not.toHaveBeenCalled();
    expect(mockClearAll).not.toHaveBeenCalled();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('com a conta já apagada, uma falha a limpar a sessão não parece erro', async () => {
    mockRpc.mockResolvedValue({ error: null });
    mockSignOut.mockRejectedValue(new Error('x'));
    mockStopTracking.mockRejectedValue(new Error('y'));
    await expect(deleteAccount()).resolves.toBeUndefined();
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
