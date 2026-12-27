import { Pressable, Text } from 'react-native';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean; locked?: boolean;
  primary?: boolean;
};

// Keep labels legible in both themes, including when an action is unavailable.
export function ProfileAction({ title, onPress, disabled = false, locked = false, primary = false }: Props) {
  const { text, surface } = usePalette();
  const filled = primary && !disabled;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || locked }}
    disabled={disabled || locked} onPress={onPress}
    style={({ pressed }) => ({
      minHeight: 52, justifyContent: 'center', padding: 14, borderRadius: 14,
      borderWidth: 1.5, borderColor: disabled ? text + '40' : filled ? text : colors.primary,
      backgroundColor: filled ? text : disabled ? text + '12' : colors.primary + '12',
      opacity: pressed ? 0.78 : 1,
    })}>
    <Text style={{ color: filled ? surface : disabled ? text + 'BB' : text,
      fontWeight: '800', fontSize: 16, textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}
