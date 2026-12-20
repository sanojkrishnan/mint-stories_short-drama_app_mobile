import { createThemeStyles } from '../theme/ThemeProvider';
import { StyleSheet, View } from 'react-native';

/** Reserve banner and row space while Home loads for the first time. */
export function HomeSkeleton() {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading stories" accessible style={styles.skeleton}>
      <View style={[styles.block, { aspectRatio: 16 / 9 }]} />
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

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  skeleton: { paddingHorizontal: 16, gap: 16 },
  block: { borderRadius: 18, backgroundColor: palette.text, opacity: 0.1 },
  tile: { flex: 1, aspectRatio: 3 / 4 },
  row: { flexDirection: 'row', gap: 6 },
}));
