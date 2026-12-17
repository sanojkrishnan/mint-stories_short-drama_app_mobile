import { View } from 'react-native';
import { MintCoin } from '../theme/MintCoin';
import { RewardsScreen } from '../screens/RewardsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { usePalette } from '../theme/ThemeProvider';
import { DiscoverStack, HomeStack, LibraryStack } from './HomeStack';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';

const paths = {
  Home: 'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  Discover: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M16 8 14 14 8 16 10 10Z',
  Library: 'M4 4V20M9 4V20M14 5 20 20',
  Profile: 'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7 M4 21C4 12 20 12 20 21Z',
};

type TabName = keyof typeof paths | 'Rewards';
type TabRoute = { route: { name: TabName } };
const Tabs = createBottomTabNavigator<Record<TabName, undefined>>();


/** Draw each tab with the selected theme color. */
function tabOptions({ route }: TabRoute): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarLabelStyle: { fontWeight: '600', fontSize: 12 },
    tabBarStyle: { elevation: 0, shadowOpacity: 0, borderTopWidth: 1 },
    // Render a line icon for the current route.
    tabBarIcon: ({ color, size, focused }) => route.name === 'Rewards' ? (
      <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
        transform: [{ translateY: -8 }], backgroundColor: focused ? colors.primary : colors.background,
        shadowColor: colors.ink, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 5, elevation: 5 }}>
        <MintCoin size={focused ? 42 : 39} />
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
  const theme = {
    ...DefaultTheme,
    dark: palette.dark,
    colors: {
      primary: colors.primary, background: palette.surface, card: palette.surface,
      text: palette.text, border: palette.dark ? colors.ink : colors.ink + '33', notification: colors.primary,
    },
  };
  return (
    <NavigationContainer theme={theme}>
      <Tabs.Navigator screenOptions={tabOptions}>
        <Tabs.Screen name="Home" component={HomeStack} />
        <Tabs.Screen name="Discover" component={DiscoverStack} />
        <Tabs.Screen name="Rewards" component={RewardsScreen} options={{
          tabBarLabelStyle: { fontSize: 12, fontWeight: '800', color: colors.primary },
        }} />
        <Tabs.Screen name="Library" component={LibraryStack} />
        <Tabs.Screen name="Profile" component={ProfileScreen} />
      </Tabs.Navigator>
    </NavigationContainer>
  );
}
