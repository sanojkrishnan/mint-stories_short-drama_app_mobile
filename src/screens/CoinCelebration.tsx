import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { usePalette } from '../theme/ThemeProvider';

const blur = requireOptionalNativeModule('ExpoBlur') ? require('expo-blur') as typeof import('expo-blur') : undefined;
export const RewardBlurTarget = blur?.BlurTargetView ?? View;
const sound = require('../../assets/vidssave.com coins clink sound effects 48KBPS.mp3');

// Older builds can still collect rewards without the native audio module.
function playClink() {
  if (!requireOptionalNativeModule('ExpoAudio')) return;
  try {
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    const player = createAudioPlayer(sound);
    player.volume = 0.75;
    player.play();
    return player;
  } catch {
    return undefined;
  }
}

// Run the burst and the wallet confirmation on one native animation timeline.
export function CoinCelebration({ coins, target, dismiss }: {
  coins: number; target: RefObject<ComponentRef<typeof View> | null>; dismiss: () => void;
}) {
  const { dark, surface, text } = usePalette();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const player = playClink();
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 1750, easing: Easing.linear, useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished) dismiss(); });
    return () => {
      animation.stop();
      player?.remove();
    };
  }, [progress, dismiss]);

  const opacity = progress.interpolate({ inputRange: [0, 0.08, 0.82, 1], outputRange: [0, 1, 1, 0] });
  const scale = progress.interpolate({ inputRange: [0, 0.16, 0.24, 0.82, 1], outputRange: [0.3, 1.12, 1, 1, 0.9] });
  return <Animated.View accessibilityViewIsModal style={[StyleSheet.absoluteFill, {
    opacity, alignItems: 'center', justifyContent: 'center',
  }]}>
    {blur && <blur.BlurView style={StyleSheet.absoluteFill} blurTarget={target}
      blurMethod="dimezisBlurView" intensity={65} tint={dark ? 'dark' : 'light'} />}
    <View style={[StyleSheet.absoluteFill, { backgroundColor: surface, opacity: blur ? 0.55 : 0.9 }]} />
    <View style={{ alignItems: 'center', justifyContent: 'center', width: 120, height: 120 }}>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = index * Math.PI / 5;
        const radius = index % 2 ? 102 : 132;
        const distance = progress.interpolate({ inputRange: [0.06, 0.26, 0.52],
          outputRange: [0, radius * 0.8, radius], extrapolate: 'clamp' });
        return <Animated.View key={index} style={{ position: 'absolute',
          opacity: progress.interpolate({ inputRange: [0.06, 0.16, 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
          transform: [{ translateX: Animated.multiply(distance, Math.cos(angle)) },
            { translateY: Animated.multiply(distance, Math.sin(angle)) }] }}>
          <MintCoin size={index % 2 ? 14 : 22} />
        </Animated.View>;
      })}
      <Animated.View style={{ transform: [{ perspective: 600 }, { scale },
        { rotateY: progress.interpolate({ inputRange: [0, 0.28], outputRange: ['-270deg', '0deg'], extrapolate: 'clamp' }) }] }}>
        <MintCoin size={112} />
      </Animated.View>
    </View>
    <Text accessibilityLiveRegion="polite" style={{ color: text, fontSize: 28, fontWeight: '800',
      textAlign: 'center', paddingHorizontal: 16, marginTop: 16 }}>+{mintAmount(coins)}</Text>
    <Text style={{ color: text, fontSize: 16, marginTop: 6 }}>Added to your balance</Text>
  </Animated.View>;
}
