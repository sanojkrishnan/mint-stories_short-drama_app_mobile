import { SectionBoundary } from '../loading/SectionBoundary';
import { DramaScreen } from '../drama/DramaScreen';
import { createNativeStackNavigator, type NativeStackHeaderProps, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { opensPlayer } from '../player/PlayerTransition';
import { PlayerScreen } from '../player/PlayerScreen';
import type { Episode } from '../services/drama';
import { HomeScreen } from '../home/HomeScreen';
import { ForYouScreen } from '../catalogue/ForYouScreen';
import { SearchScreen } from '../catalogue/SearchScreen';
import { LibraryScreen } from '../library/LibraryScreen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../screens/ScreenHeader';
import { colors } from '../theme/colors';

type HomeRoutes = {
  Catalogue: undefined;
  Browse: undefined;
  Saved: undefined;
  Search: undefined;
  Drama: { dramaId: string };
  Player: { eligible: number[]; requiresUnlock: number[]; continued?: boolean; swipedToSeries?: boolean; pickerSlide?: boolean; seriesTitle?: string; featuredCoverUrl?: string; coverUrl?: string; synopsis?: string; dramaId: string; episodes: Episode[]; total: number; episodeNumber: number; positionSeconds: number };
};

export type HomeProps = NativeStackScreenProps<HomeRoutes, 'Catalogue'>;
export type ForYouProps = NativeStackScreenProps<HomeRoutes, 'Browse'>;
export type SearchProps = NativeStackScreenProps<HomeRoutes, 'Search'>;
export type LibraryProps = NativeStackScreenProps<HomeRoutes, 'Saved'>;
export type DramaProps = NativeStackScreenProps<HomeRoutes, 'Drama'>;
const Stack = createNativeStackNavigator<HomeRoutes>();

export type PlayerProps = NativeStackScreenProps<HomeRoutes, 'Player'>;

/** Preserve the Home scroll position when returning from a drama. */
export function HomeStack() {
  return <StoryStack start="Catalogue" />;
}

// Keep For You navigation independent from Home.
export function ForYouStack() {
  return <StoryStack start="Browse" />;
}

// Return to the active library segment after viewing a drama.
export function LibraryStack() {
  return <StoryStack start="Saved" />;
}

// Keep back navigation on detail pages while sharing tab header dimensions.
function renderHeader({ navigation, options }: NativeStackHeaderProps) {
  return <SafeAreaView edges={['left', 'right']}>
    <ScreenHeader title={options.title} back={navigation.goBack} />
  </SafeAreaView>;
}

// Share detail and playback routes across catalogue tabs.
function StoryStack({ start }: { start: 'Catalogue' | 'Browse' | 'Saved' }) {
  return (
    <Stack.Navigator screenLayout={({ children, route }) => (
          <SectionBoundary key={route.key} screen label="this screen">{children}</SectionBoundary>
        )} initialRouteName={start} screenOptions={{ header: renderHeader, animation: 'fade' }}>
      <Stack.Screen name="Catalogue" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Browse" component={ForYouScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Saved" component={LibraryScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
      <Stack.Screen name="Drama" component={DramaScreen} options={{ title: 'Drama detail' }} />
      <Stack.Screen name="Player" component={PlayerScreen} options={({ route }) => ({
        headerShown: false,
        presentation: !opensPlayer(route.params)
          ? 'card' : 'transparentModal',
        contentStyle: { backgroundColor: !opensPlayer(route.params)
          ? colors.playerBlack : 'transparent' },
        // The pager has already moved a full screen for a manual swipe.
        animation: route.params.swipedToSeries || route.params.pickerSlide === false ? 'none'
          : route.params.continued || route.params.pickerSlide ? 'slide_from_bottom' : 'none',
        animationTypeForReplace: 'push',
      })} />
    </Stack.Navigator>
  );
}
