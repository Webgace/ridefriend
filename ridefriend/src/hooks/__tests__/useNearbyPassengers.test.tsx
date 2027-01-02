// Ficheiro: src/hooks/__tests__/useNearbyPassengers.test.tsx | Função: a lista do motorista não pode recarregar em ciclo
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useNearbyPassengers } from '../useNearbyContacts';

const mockRpc = jest.fn(async () => ({ data: [], error: null }));
jest.mock('@services/supabase', () => ({ supabase: { rpc: () => mockRpc() } }));
jest.mock('@services/realtime.service', () => ({}));
const mockAuth = { user: { id: 'u1' } };
jest.mock('@store/authStore', () => ({ useAuthStore: () => mockAuth }));
jest.mock('@store/marketStore', () => ({ useMarketStore: () => ({ config: { code: 'ao' } }) }));

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)));

it('pede uma vez por rota e actualiza de tempos a tempos sem piscar', async () => {
  jest.useFakeTimers();
  const loading: boolean[] = [];
  let destLat = -8.9;
  const Probe = () => {
    // Objecto novo em cada render, como faz o useDriverMode.
    const route = { origin: { lat: -8.8, lng: 13.2 }, dest: { lat: destLat, lng: 13.1 } };
    loading.push(useNearbyPassengers(route, true).isLoading);
    return null;
  };
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(<Probe />);
  });
  await settle();
  expect(mockRpc).toHaveBeenCalledTimes(1);

  loading.length = 0;
  await act(async () => void (await jest.advanceTimersByTimeAsync(20_000)));
  expect(mockRpc).toHaveBeenCalledTimes(2);
  expect(loading).not.toContain(true);

  destLat = -8.95;
  await act(async () => tree.update(<Probe />));
  await settle();
  expect(mockRpc).toHaveBeenCalledTimes(3);

  await act(async () => tree.unmount());
  await jest.advanceTimersByTimeAsync(60_000);
  expect(mockRpc).toHaveBeenCalledTimes(3);
  jest.useRealTimers();
});
