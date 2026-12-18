import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

// Keep wrapped feedback aligned with the associated field in both themes.
export function FieldNotice({ message }: { message?: string }) {
  const { text } = usePalette();
  if (!message) return null;
  return <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
    style={{ color: text, fontSize: 14, lineHeight: 20, paddingLeft: 10,
      borderLeftWidth: 3, borderLeftColor: colors.primary }}>{message}</Text>;
}

type Props = {
  label: string;
  value: string;
  update: (value: string) => void;
  existing?: boolean;
  busy: boolean;
  error?: string;
};

// Reserve a separate touch area so long passwords never overlap the eye.
export function PasswordField({ label, value, update, existing, busy, error }: Props) {
  const { text } = usePalette();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 8 }}>
    <Text style={{ color: text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1,
      borderColor: focused ? colors.primary : text + (error ? '99' : '26'), backgroundColor: text + '06' }}>
      <TextInput style={{ flex: 1, minWidth: 0, minHeight: 50, color: text, fontSize: 16,
        paddingLeft: 14, paddingRight: 4, paddingVertical: 14 }} value={value} onChangeText={update}
        accessibilityLabel={label} placeholder={label} placeholderTextColor={text + '80'}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        maxLength={128} autoCorrect={false} autoCapitalize="none" editable={!busy}
        autoComplete={existing ? 'current-password' : 'new-password'} secureTextEntry={!visible} />
      <Pressable accessibilityRole="button" disabled={busy}
        accessibilityLabel={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onPress={() => setVisible(previous => !previous)}
        style={({ pressed }) => ({ width: 50, minHeight: 50, alignItems: 'center',
          justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
        <Svg width={22} height={22} viewBox="0 0 24 24" stroke={text} fill="none" strokeWidth={1.8}>
          <Path d="M2 12Q12 -4 22 12Q12 28 2 12Z" />
          <Circle cx={12} cy={12} r={3} />
          {visible && <Path d="M3 3L21 21" strokeLinecap="round" />}
        </Svg>
      </Pressable>
    </View>
    <FieldNotice message={error} />
  </View>;
}
