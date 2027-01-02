// Ficheiro: src/components/ui/SheetOverlay.tsx | Função: fundo dos painéis inferiores, acima da barra do Android e do teclado
// No Android a app desenha por baixo da barra de navegação (edge-to-edge) e o teclado
// não encolhe os Modal: sem este espaço, o fundo do painel fica tapado.
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@constants/theme';

interface Props {
  /** Cor do fundo escurecido. */
  style?: StyleProp<ViewStyle>;
  /** Cor do espaço por baixo do painel; deve ser a do painel. */
  sheetColor?: string;
  /** Toque fora do painel. */
  onPress?: () => void;
  children: React.ReactNode;
}

/** Posição (Y) do topo do teclado, ou null quando está fechado. */
function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setTop(e.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setTop(null),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return top;
}

export default function SheetOverlay({
  style,
  sheetColor = COLORS.white,
  onPress,
  children,
}: Props) {
  const insets = useSafeAreaInsets();
  const keyboardTop = useKeyboardTop();
  const [height, setHeight] = useState(0);

  // Medido contra a altura real: se o sistema já encolheu o Modal, não soma outra vez.
  const covered = keyboardTop === null ? 0 : height - keyboardTop;
  const spacer = { backgroundColor: sheetColor, height: Math.max(insets.bottom, covered) };

  return (
    <View style={[styles.root, style]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {onPress ? (
        <Pressable style={styles.area} onPress={onPress}>
          {children}
        </Pressable>
      ) : (
        <View style={styles.area}>{children}</View>
      )}
      <View style={spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, justifyContent: 'flex-end' },
  root: { flex: 1 },
});
