// Ficheiro: src/services/__tests__/content.service.test.ts | Função: leitura e escrita dos textos do admin
const mockStore = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn(() => ({
    getString: (k: string) => mockStore.get(k),
    set: (k: string, v: string) => mockStore.set(k, v),
    delete: (k: string) => mockStore.delete(k),
  })),
}));
const mockApply = jest.fn();
jest.mock('@i18n/index', () => ({ __esModule: true, default: {} }));
jest.mock('@i18n/overrides', () => ({
  applyContentOverrides: (_i18n: unknown, rows: unknown) => mockApply(rows),
}));

const mockResult = jest.fn();
const mockBuilder: Record<string, jest.Mock> = {};
jest.mock('@services/supabase', () => ({ supabase: { from: jest.fn(() => mockBuilder) } }));

import { applyCachedContent, refreshContent, saveContentValue } from '@services/content.service';

beforeEach(() => {
  mockStore.clear();
  mockApply.mockClear();
  mockResult.mockReset();
  for (const m of ['select', 'like', 'order', 'range', 'eq', 'upsert', 'delete']) {
    mockBuilder[m] = jest.fn(() => mockBuilder);
  }
  // O query builder do Supabase é "thenable".
  (mockBuilder as Record<string, unknown>).then = (resolve: (v: unknown) => void) =>
    resolve(mockResult());
});

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ key: `ride:k${i}`, locale: 'pt', value: 'x' }));

it('lê todas as páginas quando há mais de 1000 textos', async () => {
  mockResult
    .mockReturnValueOnce({ data: rows(1000), error: null })
    .mockReturnValueOnce({ data: rows(3), error: null });
  expect(await refreshContent()).toHaveLength(1003);
  expect(mockBuilder.range).toHaveBeenLastCalledWith(1000, 1999);
});

it('guarda os textos para o arranque seguinte e não os perde se a rede falhar', async () => {
  mockResult.mockReturnValueOnce({ data: rows(1), error: null });
  await refreshContent();
  mockResult.mockReturnValueOnce({ data: null, error: { message: 'offline' } });
  await expect(refreshContent()).rejects.toThrow('offline');
  mockApply.mockClear();
  applyCachedContent();
  expect(mockApply).toHaveBeenCalledWith(rows(1));
});

it('diz que falhou quando a BD não alterou nenhuma linha (sem permissão)', async () => {
  mockResult.mockReturnValue({ data: [], error: null });
  await expect(saveContentValue('ride:sos_label', 'pt', null)).rejects.toThrow();
  expect(mockBuilder.delete).toHaveBeenCalled();
});
