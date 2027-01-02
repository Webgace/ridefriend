// Ficheiro: src/components/sos/__tests__/SosControl.test.tsx | Função: tocar no SOS abre sempre o painel
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import SOSButton from '@components/ui/SOSButton';
import SosAction from '@components/sos/SosAction';
import { useEmergencyContactStore } from '@store/emergencyContactStore';
import { sendSos } from '@services/sos.service';
import SosControl from '../SosControl';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('@components/ui/SheetOverlay', () => 'SheetOverlay');
jest.mock('@hooks/useT', () => ({ useT: () => ({ t: (key: string) => key }) }));
jest.mock('@services/location.service', () => ({ getCurrentLocation: jest.fn(async () => null) }));
jest.mock('@services/sos.service', () => ({
  sendSos: jest.fn(async () => true),
  sosSmsUrl: () => 'sms:',
  telUrl: () => 'tel:',
}));
jest.mock('@store/authStore', () => ({ useAuthStore: () => ({ name: 'Ana' }) }));
jest.mock('@store/marketStore', () => ({ useMarketStore: () => ({ emergencyNumber: '113' }) }));

const contact = { id: 'u2', name: 'Rui', phone: null, isExternal: false };
const here = { lat: -8.9, lng: 13.2 };

let app: ReactTestRenderer;
const labels = () => app.root.findAllByType(SosAction).map((a) => a.props.label);
const pressAction = (label: string) =>
  act(async () => app.root.findAllByType(SosAction).find((a) => a.props.label === label)?.props.onPress());
const passSeconds = async (seconds: number) => {
  for (let i = 0; i < seconds; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
  }
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useEmergencyContactStore.setState({ contact });
  await act(async () => {
    app = create(<SosControl myLocation={here} />);
  });
});
afterEach(async () => {
  await act(async () => app.unmount());
  jest.useRealTimers();
});

it('um toque abre o painel, mas só envia depois de confirmar', async () => {
  expect(labels()).toEqual([]);
  await act(async () => app.root.findByType(SOSButton).props.onPress());
  expect(labels()).toContain('sos_send_now');

  await passSeconds(10);
  expect(sendSos).not.toHaveBeenCalled();

  await pressAction('sos_send_now');
  expect(sendSos).toHaveBeenCalledTimes(1);
  expect(sendSos).toHaveBeenCalledWith(contact, here);
});

it('manter premido envia sozinho ao fim da contagem', async () => {
  await act(async () => app.root.findByType(SOSButton).props.onLongPress());
  await passSeconds(4);
  expect(sendSos).not.toHaveBeenCalled();
  await passSeconds(2);
  expect(sendSos).toHaveBeenCalledTimes(1);
});

it('sem contacto de emergência, um toque leva a configurar um', async () => {
  await act(async () => useEmergencyContactStore.setState({ contact: null }));
  await act(async () => app.root.findByType(SOSButton).props.onPress());
  await pressAction('sos_no_contact_cta');
  expect(mockNavigate).toHaveBeenCalledWith('EmergencyContact');
  expect(labels()).toEqual([]);
});
