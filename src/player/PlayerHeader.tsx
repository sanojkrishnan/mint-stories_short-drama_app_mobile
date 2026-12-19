import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVip } from '../services/VipMembership';
import { colors } from '../theme/colors';

type Props = {
  title?: string;
  current: number;
  back: () => void;
};

// Keep the episode number and back control above the video.
export function PlayerHeader({ title, current, back }: Props) {
  const insets = useSafeAreaInsets();
  const { pass } = useVip();

  return (
    <View pointerEvents="box-none" style={[styles.header, { top: insets.top + 4, right: insets.right + (pass ? 78 : 158) }]}>
      <Pressable accessibilityLabel="Back" accessibilityRole="button" onPress={back} style={styles.button}>
        <Text style={[styles.label, styles.chevron]}>{'\u2039'}</Text>
      </Pressable>
      <Text pointerEvents="none" numberOfLines={1} style={[styles.label, styles.number]}>EP.{current}{title ? '   ' + title : ''}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: 4, right: 6, flexDirection: 'row', alignItems: 'center' },
  button: { minWidth: 44, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  chevron: { fontSize: 38, lineHeight: 42, textShadowOffset: { width: 0, height: 1 } },
  number: { flex: 1, marginRight: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.background, textShadowColor: colors.ink, textShadowRadius: 5 },
});
