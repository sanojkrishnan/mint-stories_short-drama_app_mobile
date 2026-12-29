import { createThemeStyles } from '../theme/ThemeProvider';
import { StyleSheet, View } from 'react-native';

// Match the dimensions of a story card or featured banner during pagination.
export function StorySkeleton({ width, featured = false }: { width?: number; featured?: boolean }) {
  const styles = useStyles();
  return <View style={[styles.block, featured ? styles.banner : styles.tile, width ? { width } : !featured && styles.fill]} />;
}

// Reuse the three-column layout during initial and incremental catalogue loads.
export function StorySkeletonRows({ rows = 1 }: { rows?: number }) {
  const styles = useStyles();
  return <View accessible accessibilityLabel="Loading stories" style={styles.rows}>
    {Array.from({ length: rows }, (_, index) => (
      <View key={index} style={styles.row}>
        <StorySkeleton />
        <StorySkeleton />
        <StorySkeleton />
      </View>
    ))}
  </View>;
}

/** Reserve banner and row space while Home loads for the first time. */
export function HomeSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.skeleton}>
      <StorySkeleton featured />
      <View style={[styles.block, { height: 22, width: '40%' }]} />
      <StorySkeletonRows rows={4} />
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  skeleton: { paddingHorizontal: 16, gap: 16 },
  block: { borderRadius: 18, backgroundColor: palette.text, opacity: 0.1 },
  banner: { aspectRatio: 16 / 9 },
  tile: { aspectRatio: 3 / 4, borderRadius: 11 },
  fill: { flex: 1 },
  rows: { gap: 12 },
  row: { flexDirection: 'row', gap: 6 },
}));
