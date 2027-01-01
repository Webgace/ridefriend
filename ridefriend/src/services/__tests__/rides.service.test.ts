// Ficheiro: src/services/__tests__/rides.service.test.ts | Função: testes das boleias
const mockRpc = jest.fn();
jest.mock('@services/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

import {
  listMyRides,
  notifyContacts,
  requestRide,
  rideChangeKey,
  rideErrorKey,
  updateRide,
  type MyRide,
} from '@services/rides.service';
import { resources } from '@i18n/resources';

const texts = resources['pt-AO'].ride as Record<string, string>;
const ride = (over: Partial<MyRide>): MyRide => ({
  id: 'r1',
  role: 'passenger',
  status: 'requested',
  endReason: null,
  other: { id: 'u2', name: 'Ana', phone: null },
  origin: { lat: 1, lng: 2, name: null },
  destName: null,
  expiresAt: null,
  isRated: false,
  ...over,
});

beforeEach(() => mockRpc.mockReset().mockResolvedValue({ data: null, error: null }));

describe('rides.service', () => {
  it('envia a posição de quem pede', async () => {
    await requestRide({
      driverId: 'u2',
      origin: { lat: -8.8, lng: 13.2, name: 'Kinaxixe' },
      destName: 'Talatona',
    });
    expect(mockRpc).toHaveBeenCalledWith('request_ride', {
      p_driver_id: 'u2',
      p_origin_lat: -8.8,
      p_origin_lng: 13.2,
      p_origin_name: 'Kinaxixe',
      p_dest_name: 'Talatona',
    });
  });

  it('converte as linhas da BD e conta o tempo no relógio do telemóvel', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const row = {
      id: 'r1', role: 'driver', status: 'requested', end_reason: null,
      other_id: 'u2', other_name: 'Ana', other_phone: '+244', origin_lat: '-8.8', origin_lng: '13.2',
      origin_name: null, dest_name: 'Talatona', seconds_left: 90, is_rated: false,
    };
    mockRpc.mockResolvedValue({ data: [row, { ...row, other_id: null, seconds_left: null }], error: null });
    const [first, second] = await listMyRides();
    expect(first).toMatchObject({
      other: { id: 'u2', name: 'Ana', phone: '+244' },
      origin: { lat: -8.8, lng: 13.2 },
      expiresAt: 1_090_000,
    });
    expect(second).toMatchObject({ other: null, expiresAt: null });
    jest.restoreAllMocks();
  });

  it('só avisa mudanças feitas pela outra pessoa ou pelo tempo', () => {
    const cancelled = { status: 'cancelled' } as const;
    const key = (over: Partial<MyRide>) => rideChangeKey('requested', ride(over));
    expect(key({})).toBeNull();
    expect(key({ status: 'accepted' })).toBe('trip_accepted_toast');
    expect(key({ status: 'accepted', role: 'driver' })).toBeNull();
    expect(key({ ...cancelled, endReason: 'declined' })).toBe('trip_declined_toast');
    expect(key({ ...cancelled, endReason: 'expired' })).toBe('trip_expired_toast');
    expect(key({ ...cancelled, endReason: 'driver_cancelled' })).toBe('trip_cancelled_toast');
    expect(key({ ...cancelled, endReason: 'passenger_cancelled' })).toBeNull();
    expect(key({ ...cancelled, endReason: 'passenger_cancelled', role: 'driver' })).toBe('trip_cancelled_toast');
    expect(key({ ...cancelled, endReason: 'declined', role: 'driver' })).toBeNull();
  });

  it('propaga os erros, cada um com um texto que existe', async () => {
    const codes = ['driver_unavailable', 'ride_already_open', 'too_many_requests', 'ride_expired', 'ride_state_changed', 'timeout'];
    const keys = codes.map((c) => rideErrorKey(new Error(c)));
    expect(new Set(keys).size).toBe(codes.length);
    keys.forEach((k) => expect(texts[k]).toBeTruthy());
    mockRpc.mockResolvedValue({ data: null, error: { message: 'ride_expired' } });
    await expect(updateRide('r1', 'accept')).rejects.toThrow('ride_expired');
    await expect(notifyContacts('ride_offer', null)).rejects.toThrow();
    await expect(listMyRides()).rejects.toThrow();
  });
});
