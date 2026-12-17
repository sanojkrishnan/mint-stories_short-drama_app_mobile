import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { ThemeToggle } from '../theme/ThemeToggle';
import { CoinBalance } from '../screens/CoinBalance';
import { usePagedList } from './usePagedList';
import { useState } from 'react';
import { ActivityIndicator, Pressable, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { DiscoverProps } from '../navigation/HomeStack';
import { getCategories, getPage, type Category } from '../services/catalogue';
import type { Story } from '../services/home';
import { colors } from '../theme/colors';
import { StoryGrid } from './StoryGrid';

const all = { _id: '', name: 'All' };

// Browse the published catalogue independently of category loading failures.
export function DiscoverScreen({ navigation }: DiscoverProps) {
  const styles = useStyles();
  const palette = usePalette();
  const [category, setCategory] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Remount the paginated category strip on pull-to-refresh.
  function refreshCategories() {
    setAttempt(attempt + 1);
  }

  // Omit the category parameter for an unrestricted catalogue request.
  function loadStories(page: number, signal: AbortSignal) {
    return getPage<Story>('/dramas', page, signal, category ? { category } : {});
  }

  // Push detail onto this tab's stack to preserve the current results.
  function openDrama(story: Story) {
    navigation.navigate('Drama', { dramaId: story._id });
  }

  // Preserve the selected filter while searching.
  function openSearch() {
    navigation.navigate('Search');
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">Discover</Text>
        <Pressable onPress={openSearch} style={styles.search} accessibilityRole="button" accessibilityLabel="Search">
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6"
              fill="none" stroke={palette.text} strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </Pressable>
        <CoinBalance />
        <ThemeToggle />
      </View>
      <View>
        <CategoryFilters key={attempt} category={category} setCategory={setCategory} />
      </View>
      <StoryGrid key={category} load={loadStories} open={openDrama} onRefresh={refreshCategories}
        empty="No stories in this category yet." />
    </SafeAreaView>
  );
}

// Load category chips independently of the selected story grid.
function CategoryFilters({ category, setCategory }: { category: string; setCategory: (id: string) => void }) {
  const styles = useStyles();
  const { items, phase, retry, loadMore } = usePagedList(getCategories);

  // Keep filter identity stable across page additions.
  function categoryKey(item: Category) {
    return item._id || 'all';
  }

  // Switch to the first page of the chosen category.
  function renderCategory({ item }: { item: Category }) {
    const selected = category === item._id;
    // Reuse the same selector for the All chip.
    function selectCategory() {
      setCategory(item._id);
    }
    return (
      <Pressable onPress={selectCategory} accessibilityRole="button" accessibilityState={{ selected }}
        style={[styles.chip, selected && styles.active]}>
        <Text style={[styles.label, selected && styles.light]}>{item.name}</Text>
      </Pressable>
    );
  }

  return (
    <FlatList horizontal data={[all, ...items]} renderItem={renderCategory} keyExtractor={categoryKey}
      contentContainerStyle={styles.filters} showsHorizontalScrollIndicator={false}
      onEndReached={loadMore} onEndReachedThreshold={0.5}
      ListFooterComponent={phase === 'loading' ? <ActivityIndicator color={colors.primary} /> :
        phase === 'failed' ? <Pressable onPress={retry} accessibilityRole="button" style={styles.chip}>
          <Text style={styles.label}>Retry categories</Text>
        </Pressable> : undefined} />
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 20, paddingRight: 10, paddingTop: 12 },
  search: { padding: 11 },
  title: { flex: 1, fontSize: 30, fontWeight: '800', color: palette.text },
  filters: { gap: 8, paddingHorizontal: 20, paddingVertical: 16 },
  chip: { paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1, borderColor: colors.primary, borderRadius: 24 },
  active: { backgroundColor: colors.primary },
  label: { fontWeight: '700', color: palette.text },
  light: { color: colors.background },
}));
