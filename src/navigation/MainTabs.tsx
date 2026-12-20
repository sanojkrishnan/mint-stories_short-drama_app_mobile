import { useState } from 'react';
import { View } from 'react-native';
import { useVip } from '../services/VipMembership';
import { VipCrown } from '../screens/VipPlans';
import { MintCoin } from '../theme/MintCoin';
import { RewardsScreen } from '../screens/RewardsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { usePalette } from '../theme/ThemeProvider';
import { ForYouStack, HomeStack, LibraryStack } from './HomeStack';
import { DefaultTheme, NavigationContainer, type ParamListBase, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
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
function tabOptions({ route }: TabRoute, vip: boolean | undefined, playing: boolean): BottomTabNavigationOptions {
  const buttonSize = playing ? 31 : 46;
  const iconSize = playing ? 29 : 42;
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarLabelStyle: { fontWeight: '600', fontSize: 12 },
    tabBarStyle: { elevation: 0, shadowOpacity: 0, borderTopWidth: playing ? 0 : 1 },
    // Render a line icon for the current route.
    tabBarIcon: ({ color, size, focused }) => route.name === 'Rewards' ? (
      <View style={{ width: buttonSize, height: buttonSize, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
        transform: [{ translateY: playing ? 0 : -8 }], backgroundColor: focused ? colors.primary : colors.background,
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
  const navigation = useNavigationContainerRef<ParamListBase>();
  const [playing, setPlaying] = useState(false);

  // Keep the center icon below the seek track while the player owns the top border.
  function syncPlayer() {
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
    <NavigationContainer ref={navigation} theme={theme} onReady={syncPlayer} onStateChange={syncPlayer}>
      <Tabs.Navigator screenOptions={props => tabOptions(props, pass === undefined ? undefined : !!pass, playing)}>
        <Tabs.Screen name="Home" component={HomeStack} />
        <Tabs.Screen name="ForYou" component={ForYouStack} options={{ title: 'For You', popToTopOnBlur: true }} />
        <Tabs.Screen name="Rewards" component={RewardsScreen} options={{
          title: pass === undefined ? '' : pass ? 'VIP Pass' : 'Rewards',
          tabBarLabelStyle: { fontSize: 12, fontWeight: '800', color: colors.primary },
        }} />
        <Tabs.Screen name="Library" component={LibraryStack} />
        <Tabs.Screen name="Profile" component={ProfileScreen} />
      </Tabs.Navigator>
    </NavigationContainer>
  );
}
