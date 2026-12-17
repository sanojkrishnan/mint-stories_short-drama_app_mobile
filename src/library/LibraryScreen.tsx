import { createThemeStyles } from '../theme/ThemeProvider';
import { ThemeToggle } from '../theme/ThemeToggle';
import { CoinBalance } from '../screens/CoinBalance';
import { useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StoryGrid } from '../catalogue/StoryGrid';
import type { LibraryProps } from '../navigation/HomeStack';
import { setFavorite } from '../services/drama';
import type { Story } from '../services/home';
import { getLibraryPage, type Segment } from '../services/library';
import { colors } from '../theme/colors';

const segments: Record<Segment, string> = { favorites: 'Favorites', history: 'Watch history' };

// Reload saved titles on focus so playback and favorite edits appear on return.
export function LibraryScreen({ navigation }: LibraryProps) {
  const styles = useStyles();
  const focused = useIsFocused();
  const [segment, setSegment] = useState<Segment>('favorites');
  const [revision, setRevision] = useState(0);
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);

  // Load the requested segment with the same paging behavior as Discover.
  function loadStories(page: number, signal: AbortSignal) {
    return getLibraryPage(segment, page, signal);
  }

  // Open the drama with its saved resume position available from history.
  function openDrama(story: Story) {
    navigation.navigate('Drama', { dramaId: story._id });
  }

  // Render one of the two mutually exclusive library sections.
  function renderSegment(value: Segment) {
    const selected = segment === value;

    // Reset the grid and dismiss errors from the previous section.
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
  function renderRemove(story: Story) {
    const busy = removing === story._id;

    // Refresh all page boundaries after a confirmed deletion.
    async function removeFavorite() {
      if (pending.current) return;
      pending.current = true;
      setRemoving(story._id);
      setError('');
      try {
        await setFavorite(story._id, false);
        setRevision(revision + 1);
      } catch {
        setError('Could not remove this favorite. Please try again.');
      } finally {
        pending.current = false;
        setRemoving('');
      }
    }

    return (
      <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + story.title + ' from favorites'}
        accessibilityState={{ busy }} style={styles.remove} onPress={removeFavorite} disabled={!!removing}>
        {busy ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.removeLabel}>Remove</Text>}
      </Pressable>
    );
  }

  const favorites = segment === 'favorites';
  const empty = favorites ? 'Your favorite stories will appear here.' : 'Start an episode to see it here.';
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>Library</Text>
        <CoinBalance />
        <ThemeToggle />
      </View>
      <View style={styles.segments}>
        {renderSegment('favorites')}
        {renderSegment('history')}
      </View>
      {favorites && !!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      {focused && (
        <StoryGrid key={favorites ? 'favorites-' + revision : 'history'} load={loadStories}
          open={openDrama} empty={empty} renderAction={favorites ? renderRemove : undefined} />
      )}
    </SafeAreaView>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: 10, marginTop: 12 },
  title: { flex: 1, color: palette.text, fontSize: 30, fontWeight: '800', marginHorizontal: 20 },
  segments: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 18, borderWidth: 1,
    borderColor: colors.primary, borderRadius: 24, padding: 3 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 22 },
  selected: { backgroundColor: colors.primary },
  label: { color: palette.text, fontWeight: '700', fontSize: 15 },
  light: { color: colors.background },
  remove: { padding: 12, alignItems: 'center', minHeight: 44 },
  removeLabel: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  error: { marginHorizontal: 20, marginBottom: 12, color: palette.text, fontWeight: '600' },
}));
