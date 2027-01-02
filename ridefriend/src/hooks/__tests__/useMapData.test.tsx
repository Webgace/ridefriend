// Ficheiro: src/hooks/__tests__/useMapData.test.tsx | Função: o mapa tem de centrar na posição real
import React from 'react';
import { act, create } from 'react-test-renderer';
import { useMapData } from '../useMapData';

jest.mock('@services/location.service', () => ({
  getCurrentLocation: jest.fn(async () => ({ lat: -8.92, lng: 13.19 })),
  getPermissionStatus: jest.fn(async () => ({ location: 'granted' })),
  requestPermissions: jest.fn(async () => ({ location: 'granted' })),
  getTrackingMode: jest.fn(() => null),
  removeLocationListener: jest.fn(),
  startTracking: jest.fn(async () => true),
  stopTracking: jest.fn(async () => undefined),
}));
jest.mock('@services/geocoding.service', () => ({
  getNearestStop: jest.fn(async () => null),
  reverseGeocode: jest.fn(async () => null),
}));
jest.mock('@store/authStore', () => ({ useAuthStore: () => ({ user: { id: 'u1' } }) }));
jest.mock('@store/marketStore', () => ({
  useMarketStore: () => ({ config: { defaultCenter: { lat: -8.8383, lng: 13.2344 } } }),
}));
jest.mock('@hooks/useNearbyContacts', () => ({
  useNearbyContacts: () => ({ nearbyDrivers: [], refresh: jest.fn() }),
  useNearbyPassengersAtStop: () => ({ nearbyPassengers: [], refresh: jest.fn() }),
}));

it('a posição pedida pelo ecrã chega ao mapa, em vez do centro do mercado', async () => {
  let map!: ReturnType<typeof useMapData>;
  const Probe = () => {
    map = useMapData();
    return null;
  };
  await act(async () => {
    create(<Probe />);
  });
  expect(map.myLocation).toBeNull();

  await act(async () => {
    await map.location.getCurrentLocationOnce();
  });
  expect(map.myLocation).toEqual({ lat: -8.92, lng: 13.19 });
  expect(map.region).toMatchObject({ latitude: -8.92, longitude: 13.19 });
});
