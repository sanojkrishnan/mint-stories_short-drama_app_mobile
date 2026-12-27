import { useErrorAlert } from '../loading/useErrorAlert';
import { useIsFocused } from '@react-navigation/native';
import { useOpenSeries } from '../player/useOpenSeries';
import { VideoLoader } from '../loading/VideoLoader';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { ScreenHeader } from '../screens/ScreenHeader';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StoryGrid } from '../catalogue/StoryGrid';
import type { LibraryProps } from '../navigation/HomeStack';
import { setFavorite } from '../services/drama';
import type { Story } from '../services/home';
import { getLibraryPage, type Segment } from '../services/library';
import { colors } from '../theme/colors';

const segments: Record<Segment, string> = { favorites: 'Favorites', history: 'Watch history' };

// Mount only the selected list on entry so playback changes appear immediately.
export function LibraryScreen({ navigation }: LibraryProps) {
  const styles = useStyles();
  const focused = useIsFocused();
  const [segment, setSegment] = useState<Segment>('favorites');
  const [removing, setRemoving] = useState(new Set<string>());
  const [error, setError] = useState('');
  useErrorAlert(error);
  const pending = useRef(new Set<string>());

  const { opening, openDrama } = useOpenSeries(navigation);

  // Render one of the two mutually exclusive library sections.
  function renderSegment(value: Segment) {
    const selected = segment === value;

    // Keep the selected section when returning from the player.
    function selectSegment() {
      setSegment(value);
      setError('');
    }

    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={selectSegment}
        style={[styles.tab, selected && styles.selected]}>
        <Text style={[styles.label, selected && styles.light]}>{segments[value]}</Text>
      </Pressable>
    );
  }

  // Keep removal separate from opening the cover.
  function renderRemove(story: Story, remove: () => void) {
    const busy = removing.has(story._id);

    // Remove the confirmed favorite from the current grid.
    async function removeFavorite() {
      if (pending.current.has(story._id)) return;
      pending.current.add(story._id);
      setRemoving(new Set(pending.current));
      setError('');
      try {
        await setFavorite(story._id, false);
        remove();
      } catch {
        setError('Could not remove this favorite. Please try again.');
      } finally {
        pending.current.delete(story._id);
        setRemoving(new Set(pending.current));
      }
    }

    return (
      <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + story.title + ' from favorites'}
        accessibilityState={{ busy }} style={styles.remove} onPress={removeFavorite} disabled={busy}>
        {busy ? <Spinner color={colors.primary} /> : <Text style={styles.removeLabel}>Remove</Text>}
      </Pressable>
    );
  }

  const favorites = segment === 'favorites';
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.screen}>
      <ScreenHeader title="Library" />
      <View style={styles.segments}>
        {renderSegment('favorites')}
        {renderSegment('history')}
      </View>
      {favorites && !!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      {focused && <StoryGrid key={segment} load={(page, signal) => getLibraryPage(segment, page, signal)}
        open={openDrama} renderAction={favorites ? renderRemove : undefined}
        empty={favorites ? 'Your favorite stories will appear here.' : 'Start an episode to see it here.'} />}
      {opening && <VideoLoader />}
    </SafeAreaView>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  segments: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 18, borderWidth: 1,
    borderColor: colors.primary, borderRadius: 24, padding: 3 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 22 },
  selected: { backgroundColor: colors.primary },
  label: { color: palette.text, fontWeight: '700', fontSize: 15 },
  light: { color: colors.background },
  remove: { paddingVertical: 12, alignItems: 'center', minHeight: 44 },
  removeLabel: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  error: { marginHorizontal: 20, marginBottom: 12, color: palette.text, fontWeight: '600' },
}));
