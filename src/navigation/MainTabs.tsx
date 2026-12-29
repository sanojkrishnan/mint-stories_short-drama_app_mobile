import { SectionBoundary } from '../loading/SectionBoundary';
import { ResumeCard, ResumeCatalogue } from '../home/ResumeCard';
import type { HomeData } from '../services/home';
import { useSeriesOpener } from '../player/useOpenSeries';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useVip } from '../services/VipMembership';
import { VipCrown } from '../screens/VipPlans';
import { MintCoin } from '../theme/MintCoin';
import { RewardsScreen } from '../screens/RewardsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { usePalette } from '../theme/ThemeProvider';
import { ForYouStack, HomeStack, LibraryStack } from './HomeStack';
import { DefaultTheme, NavigationContainer, type ParamListBase, useNavigationContainerRef } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';

const paths = {
  Home: 'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  ForYou: 'M7 3H17Q21 3 21 7V17Q21 21 17 21H7Q3 21 3 17V7Q3 3 7 3Z M10 8L16 12L10 16Z',
  Library: 'M4 4V20M9 4V20M14 5 20 20',
  Profile: 'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7 M4 21C4 12 20 12 20 21Z',
};

type TabName = keyof typeof paths | 'Rewards';
type TabRoute = { route: { name: TabName } };
const Tabs = createBottomTabNavigator<Record<TabName, undefined>>();


/** Draw each tab with the selected theme color. */
function tabOptions({ route }: TabRoute, vip: boolean | undefined, playing: boolean, surface: string, fontSize: number): BottomTabNavigationOptions {
  const buttonSize = 46;
  const iconSize = 42;
  return {
    headerShown: false,
    animation: 'fade',
    transitionSpec: { animation: 'timing', config: { duration: 160 } },
    tabBarActiveTintColor: colors.primary,
    tabBarLabelPosition: 'below-icon',
    tabBarLabelStyle: { fontWeight: '600', fontSize },
    tabBarStyle: playing ? { display: 'none' } : { elevation: 0, shadowOpacity: 0, borderTopWidth: 1 },
    // Render a line icon for the current route.
    tabBarIcon: ({ color, size, focused }) => route.name === 'Rewards' ? (
      <View style={{ width: buttonSize, height: buttonSize, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
        transform: [{ translateY: -8 }], backgroundColor: focused ? colors.primary : surface,
        shadowColor: colors.ink, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 5, elevation: 5 }}>
        {vip !== undefined && (vip ? <VipCrown size={iconSize} /> : <MintCoin size={iconSize} />)}
      </View>
    ) : (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={paths[route.name]} stroke={color} strokeWidth={2}
          strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    ),
  };
}

/** Mount the five primary destinations with Home selected first. */
export function MainTabs() {
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const fontSize = Math.max(10, Math.min(12, Math.floor(width / 29)));
  const navigation = useNavigationContainerRef<ParamListBase>();
  const [playing, setPlaying] = useState(false);
  const [footerTop, setFooterTop] = useState(0);
  const [catalogue, setCatalogue] = useState<HomeData>();
  const { openDrama, opening, cancel } = useSeriesOpener(params => {
    const state = navigation.getRootState();
    if (!state) return;
    const tab = state.routes[state.index].name;
    navigation.navigate(tab === 'Library' ? 'Library' : 'Home', { screen: 'Player', params, initial: false });
  });

  // Let the focused player own the bottom bar.
  function syncPlayer() {
    cancel();
    const name = navigation.getCurrentRoute()?.name;
    setPlaying(name === 'Player' || name === 'Browse');
  }
  const { pass } = useVip();
  const theme = {
    ...DefaultTheme,
    dark: palette.dark,
    colors: {
      primary: colors.primary, background: palette.surface, card: palette.surface,
      text: palette.text, border: palette.dark ? colors.ink : colors.ink + '33', notification: colors.primary,
    },
  };
  return (
    <ResumeCatalogue.Provider value={setCatalogue}>
      <NavigationContainer ref={navigation} theme={theme} onReady={syncPlayer} onStateChange={syncPlayer}>
        <Tabs.Navigator screenLayout={({ children, route }) => (
          <SectionBoundary key={route.key} screen label="this screen">{children}</SectionBoundary>
        )}
          tabBar={props => (
            <View onLayout={({ nativeEvent: { layout } }) => {
              // Keep the last visible height while playback hides the footer.
              if (layout.height > 0 && layout.y > 0) setFooterTop(layout.y);
            }}>
              <BottomTabBar {...props} />
            </View>
          )}
          screenOptions={props => tabOptions(props, pass === undefined ? undefined : !!pass, playing, palette.surface, fontSize)}>
          <Tabs.Screen name="Home" component={HomeStack} />
          <Tabs.Screen name="ForYou" component={ForYouStack} options={{ title: 'For You', popToTopOnBlur: true }} />
          <Tabs.Screen name="Rewards" component={RewardsScreen} options={{
            title: pass === undefined ? '' : pass ? 'VIP Pass' : 'Rewards',
            tabBarLabelStyle: { fontSize, fontWeight: '800', color: colors.primary },
          }} />
          <Tabs.Screen name="Library" component={LibraryStack} />
          <Tabs.Screen name="Profile" component={ProfileScreen} />
        </Tabs.Navigator>
      </NavigationContainer>
      <ResumeCard catalogue={catalogue} hidden={playing || !footerTop} footerTop={footerTop}
        cancel={cancel} open={openDrama} busy={opening} />
    </ResumeCatalogue.Provider>
  );
}
