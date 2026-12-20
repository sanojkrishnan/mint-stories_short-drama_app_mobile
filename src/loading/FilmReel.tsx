import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "../theme/colors";

const SIZE = 44;
const C = SIZE / 2;
const HOLES = 5;

// Real cut-outs (even-odd), so the artwork shows through the openings.
function circle(x: number, y: number, r: number) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

const holes = Array.from({ length: HOLES }, (_, i) => {
  const a = (i * Math.PI * 2) / HOLES;
  return circle(C + Math.sin(a) * 10.5, C - Math.cos(a) * 10.5, 4.6);
}).join(" ");

const reel = [circle(C, C, 19), circle(C, C, 3), holes].join(" ");

export function FilmReel() {
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: 1800,
        easing: Easing.linear,
        isInteraction: false,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [phase]);

  const rotation = phase.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading episode"
      style={[
        StyleSheet.absoluteFill,
        { alignItems: "center", justifyContent: "center" },
      ]}
    >
      <Animated.View style={{ transform: [{ rotate: rotation }] }}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Path
            d={reel}
            fillRule="evenodd"
            fill={colors.background}
            stroke={colors.ink}
            strokeWidth={0.75}
            strokeOpacity={0.5}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
