// Ficheiro: src/services/__tests__/sos.service.test.ts | Função: o SOS só confirma o que saiu
const mockRpc = jest.fn();
jest.mock('@services/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

import { sendSos, sosSmsUrl } from '@services/sos.service';

const ana = { id: 'u2', name: 'Ana', phone: '+244 900', isExternal: false };
const here = { lat: -8.8, lng: 13.2 };
/** Resposta de send_sos seguida dos estados que get_sos_status vai devolver. */
function server(...statuses: string[]) {
  mockRpc.mockImplementation(async (fn: string) => ({
    data: fn === 'send_sos' ? 's1' : statuses.shift() ?? 'pending',
    error: null,
  }));
}

async function outcome(promise: Promise<boolean>) {
  await jest.advanceTimersByTimeAsync(10_000);
  return promise;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockRpc.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('sendSos', () => {
  it('confirma só depois de o aviso ser aceite', async () => {
    server('pending', 'sent');
    await expect(outcome(sendSos(ana, here))).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('send_sos', {
      p_contact_user_id: 'u2',
      p_lat: -8.8,
      p_lng: 13.2,
      p_test: false,
    });
  });

  it('não confirma um aviso recusado ou sem resposta', async () => {
    server('failed');
    await expect(outcome(sendSos(ana, here))).resolves.toBe(false);
    server();
    await expect(outcome(sendSos(ana, here))).resolves.toBe(false);
  });

  it('não confirma sem rede, mesmo que o pedido fique pendurado', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'Network request failed' } });
    await expect(outcome(sendSos(ana, here))).resolves.toBe(false);
    mockRpc.mockReturnValue(new Promise(() => undefined));
    await expect(outcome(sendSos(ana, here))).resolves.toBe(false);
  });

  it('um número externo fica registado mas depende da SMS; sem GPS envia na mesma', async () => {
    server();
    await expect(outcome(sendSos({ ...ana, isExternal: true }, null))).resolves.toBe(false);
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_contact_user_id: null, p_lat: null });
  });
});

it('a SMS leva o nome e o mapa, na língua do mercado', () => {
  const body = (url: string) => decodeURIComponent(url.split('body=')[1]);
  const url = sosSmsUrl('+244 900', 'Paula', here, 'pt-AO');
  expect(url).toMatch(/^sms:\+244900[&?]body=/);
  expect(body(url)).toBe(
    'RideFriend SOS: Paula precisa de ajuda. Localização: https://maps.google.com/?q=-8.8,13.2',
  );
  expect(body(sosSmsUrl('1', 'Paula', null, 'en-NG'))).toBe('RideFriend SOS: Paula needs help.');
});
