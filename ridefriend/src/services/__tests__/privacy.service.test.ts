// Ficheiro: src/services/__tests__/privacy.service.test.ts | Função: testes da visibilidade da localização
const mockStore = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn(() => ({
    getString: (k: string) => mockStore.get(k),
    delete: (k: string) => mockStore.delete(k),
  })),
}));

const mockBuilder: Record<string, jest.Mock> = {};
jest.mock('@services/supabase', () => ({ supabase: { from: jest.fn(() => mockBuilder) } }));

import {
  loadLocationVisibility,
  migrateLegacyLocationVisibility,
  saveLocationVisibility,
} from '@services/privacy.service';

const KEY = 'settings.privacy';

beforeEach(() => {
  mockStore.clear();
  for (const m of ['select', 'update', 'eq']) mockBuilder[m] = jest.fn(() => mockBuilder);
  mockBuilder.maybeSingle = jest.fn(async () => ({ data: { id: 'u1' }, error: null }));
  mockBuilder.single = jest.fn(async () => ({
    data: { location_visibility: 'family' },
    error: null,
  }));
});

describe('privacy.service', () => {
  it('grava a escolha na BD', async () => {
    await saveLocationVisibility('u1', 'none');
    expect(mockBuilder.update).toHaveBeenCalledWith({ location_visibility: 'none' });
    expect(mockBuilder.eq).toHaveBeenCalledWith('id', 'u1');
  });

  it('falha se nenhuma linha foi alterada', async () => {
    mockBuilder.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(saveLocationVisibility('u1', 'none')).rejects.toThrow();
  });

  it('envia a escolha restritiva antiga e só depois a apaga', async () => {
    mockStore.set(KEY, 'none');
    mockBuilder.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    await expect(migrateLegacyLocationVisibility('u1')).rejects.toThrow('offline');
    expect(mockStore.get(KEY)).toBe('none');

    await migrateLegacyLocationVisibility('u1');
    expect(mockBuilder.update).toHaveBeenLastCalledWith({ location_visibility: 'none' });
    expect(mockStore.has(KEY)).toBe(false);
  });

  it("nunca envia o 'all' antigo", async () => {
    mockStore.set(KEY, 'all');
    await migrateLegacyLocationVisibility('u1');
    expect(mockBuilder.update).not.toHaveBeenCalled();
    expect(mockStore.has(KEY)).toBe(false);
  });

  it('lê o valor da BD', async () => {
    await expect(loadLocationVisibility('u1')).resolves.toBe('family');
  });
});
