import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

interface ResponsiveScreenProps {
  children: React.ReactNode;
  backgroundColor?: string;
  edges?: readonly Edge[];
  maxWidth?: number;
  keyboardAvoiding?: boolean;
  keyboardVerticalOffset?: number;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Contenedor seguro y adaptable a cualquier tamaño de pantalla (notch, Android edge-to-edge y tablets).
 */
export function ResponsiveScreen({
  children,
  backgroundColor = '#FFFFFF',
  edges = ['top', 'bottom', 'left', 'right'],
  maxWidth = 760,
  keyboardAvoiding = false,
  keyboardVerticalOffset = 0,
  contentStyle,
}: ResponsiveScreenProps) {
  const inner = (
    <View style={[styles.inner, { maxWidth }, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]} edges={edges}>
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={keyboardVerticalOffset}
        >
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
});
