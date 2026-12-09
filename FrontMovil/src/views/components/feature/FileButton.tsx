import React from 'react';
import { Text, Pressable } from 'react-native';
import styles from '../../../styles/featureStyles';
import { colors } from '../../theme';

interface FileButtonProps {
  label: string;
  value?: string;
  onPress: () => void;
}

export default function FileButton({
  label,
  value,
  onPress,
}: FileButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.filePicker,
        {
          opacity: pressed ? 0.6 : 1,
          cursor: 'pointer',
        },
      ]}
    >
      <Text style={{ fontWeight: '800', color: colors.dark }}>
        {label}
      </Text>

      <Text
        style={{
          fontSize: 12,
          color: colors.muted,
          marginTop: 4,
        }}
      >
        {value || 'Seleccionar archivo'}
      </Text>
    </Pressable>
  );
}