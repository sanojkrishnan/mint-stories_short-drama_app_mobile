import { createThemeStyles } from '../theme/ThemeProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

/** Reserve banner and row space while Home loads for the first time. */
export function HomeSkeleton() {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading stories" accessible style={styles.skeleton}>
      <View style={[styles.block, { height: 216 }]} />
      <View style={[styles.block, { height: 40, width: '80%' }]} />
      <View style={[styles.block, { height: 22, width: '40%' }]} />
      <View style={styles.row}>
        <View style={[styles.block, styles.tile]} />
        <View style={[styles.block, styles.tile]} />
        <View style={[styles.block, styles.tile]} />
      </View>
    </View>
  );
}

/** Offer a retry for failures and a refresh when the catalogue is empty. */
export function HomeNotice({ message, retry, empty }: {
  message: string;
  retry: () => void;
  empty?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.message}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
        <Text style={styles.action}>{empty ? 'Refresh' : 'Retry'}</Text>
      </Pressable>
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  skeleton: { paddingHorizontal: 20, gap: 22 },
  block: { borderRadius: 18, backgroundColor: palette.text, opacity: 0.1 },
  tile: { width: 138, height: 190 },
  row: { flexDirection: 'row', gap: 12 },
  notice: { padding: 24, alignItems: 'center', gap: 16 },
  message: { fontSize: 16, color: palette.text, textAlign: 'center' },
  button: { paddingVertical: 13, paddingHorizontal: 24, backgroundColor: palette.text, borderRadius: 24 },
  action: { color: palette.surface, fontWeight: '700' },
}));
