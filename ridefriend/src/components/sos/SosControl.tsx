// Ficheiro: src/components/sos/SosControl.tsx | Função: botão SOS e o seu painel, iguais em todos os ecrãs (P8)
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { Coords } from '@services/sos.service';
import SOSButton from '@components/ui/SOSButton';
import SOSConfirmSheet from '@components/sos/SOSConfirmSheet';

interface Props {
  myLocation: Coords | null;
}

export default function SosControl({ myLocation }: Props) {
  const navigation = useNavigation<any>();
  const [openedBy, setOpenedBy] = useState<'tap' | 'hold' | null>(null);

  return (
    <>
      <SOSButton onPress={() => setOpenedBy('tap')} onLongPress={() => setOpenedBy('hold')} />
      <SOSConfirmSheet
        visible={openedBy !== null}
        autoSend={openedBy === 'hold'}
        myLocation={myLocation}
        onClose={() => setOpenedBy(null)}
        onConfigureContact={() => navigation.navigate('EmergencyContact')}
      />
    </>
  );
}
