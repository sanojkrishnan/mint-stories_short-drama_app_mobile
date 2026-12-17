import { DramaScreen } from '../drama/DramaScreen';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { PlayerScreen } from '../player/PlayerScreen';
import type { Episode } from '../services/drama';
import { HomeScreen } from '../home/HomeScreen';
import { DiscoverScreen } from '../catalogue/DiscoverScreen';
import { SearchScreen } from '../catalogue/SearchScreen';
import { LibraryScreen } from '../library/LibraryScreen';
import { usePalette } from '../theme/ThemeProvider';
import { ThemeToggle } from '../theme/ThemeToggle';

type HomeRoutes = {
  Catalogue: undefined;
  Browse: undefined;
  Saved: undefined;
  Search: undefined;
  Drama: { dramaId: string };
  Player: { continued?: boolean; seriesTitle?: string; coverUrl?: string; synopsis?: string; dramaId: string; episodes: Episode[]; total: number; episodeNumber: number; positionSeconds: number };
};

export type HomeProps = NativeStackScreenProps<HomeRoutes, 'Catalogue'>;
export type DiscoverProps = NativeStackScreenProps<HomeRoutes, 'Browse'>;
export type SearchProps = NativeStackScreenProps<HomeRoutes, 'Search'>;
export type LibraryProps = NativeStackScreenProps<HomeRoutes, 'Saved'>;
export type DramaProps = NativeStackScreenProps<HomeRoutes, 'Drama'>;
const Stack = createNativeStackNavigator<HomeRoutes>();

export type PlayerProps = NativeStackScreenProps<HomeRoutes, 'Player'>;

/** Preserve the Home scroll position when returning from a drama. */
export function HomeStack() {
  return <StoryStack start="Catalogue" />;
}

// Keep Discover navigation independent from Home.
export function DiscoverStack() {
  return <StoryStack start="Browse" />;
}

// Return to the active library segment after viewing a drama.
export function LibraryStack() {
  return <StoryStack start="Saved" />;
}

// Mount a separate toggle in each native header.
function renderThemeToggle() {
  return <ThemeToggle />;
}

// Share detail and playback routes across catalogue tabs.
function StoryStack({ start }: { start: 'Catalogue' | 'Browse' | 'Saved' }) {
  const palette = usePalette();
  return (
    <Stack.Navigator initialRouteName={start} screenOptions={{ headerRight: renderThemeToggle, headerTintColor: palette.text, headerShadowVisible: false }}>
      <Stack.Screen name="Catalogue" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Browse" component={DiscoverScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Saved" component={LibraryScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
      <Stack.Screen name="Drama" component={DramaScreen} options={{ title: 'Drama detail' }} />
      <Stack.Screen name="Player" component={PlayerScreen} options={({ route }) => ({
        headerShown: false, animation: route.params.continued ? 'slide_from_bottom' : 'default',
        animationTypeForReplace: 'push',
      })} />
    </Stack.Navigator>
  );
}
