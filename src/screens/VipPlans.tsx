import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Product } from '../services/rewards';
import { colors } from '../theme/colors';
import { createThemeStyles } from '../theme/ThemeProvider';

// Reuse the pass emblem for the profile avatar and center tab.
export function VipCrown({ size = 26 }: { size?: number }) {
  return <View accessibilityLabel="VIP" style={{ width: size, height: size, borderRadius: size / 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coinGold,
    borderColor: colors.coinHighlight, borderWidth: 1.5 }}>
    <Svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24">
      <Path fill={colors.ink} d="M2 6l5.5 4L12 3l4.5 7L22 6l-2 11H4zM4 19h16v2H4z" />
    </Svg>
  </View>;
}

// Keep the crown legible against both bright video frames and dark artwork.
export function VipBadge({ active = false }: { active?: boolean }) {
  const styles = useStyles();
  return <View style={styles.badge}>
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path fill={colors.coinEdge} d="M2 6l5.5 4L12 3l4.5 7L22 6l-2 11H4zM4 19h16v2H4z" />
    </Svg>
    <Text style={styles.title}>{active ? 'VIP active' : 'VIP'}</Text>
  </View>;
}

type Props = { products: Product[]; vipStartedAt?: string | null; vipUntil?: string | null; busy?: boolean;
  guest?: boolean; select?: (product: Product) => void };

// Count down to the registration deadline even after returning from the background.
function remainingTime(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  const days = Math.floor(seconds / 86400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  return (days ? days + 'd ' : '') + clock;
}

const benefits = [
  ['All series', 'M3 5h18v14H3z M10 9l5 3-5 3z'],
  ['No ads', 'M4 4l16 16 M8 5h13v14h-1 M16 19H3V5h1'],
  ['All episodes', 'M5 11V8a7 7 0 0 1 14 0 M4 11h16v10H4z M12 15v2'],
  ['1080p Full HD', 'M2 4h20v14H2z M8 21h8 M6 8v6 M10 8v6 M6 11h4 M14 8h2a3 3 0 0 1 0 6h-2z'],
  ['Picture in picture', 'M2 4h20v16H2z M11 11h8v6h-8z'],
  ['No extra fees', 'M3 5h18v16H3z M7 3v4 M17 3v4 M8 14l3 3 5-6'],
  ['No auto-renewal', 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20 M12 6v6l4 2'],
];

// Render the same signed-in offers and expiry across the player and Rewards.
export function VipPlans({ products, vipStartedAt, vipUntil, busy, guest, select }: Props) {
  const styles = useStyles();
  const [now, setNow] = useState(Date.now);
  const offer = products.find(product => product.offer)?.offer;
  const remaining = offer ? Date.parse(offer.expiresAt) - now : 0;
  const active = remaining > 0 && !vipUntil;
  // Stop ticking once the standard price replaces the welcome offer.
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  return <View style={styles.card}>
    <View style={styles.row}>
      <VipBadge active={!!vipUntil} />
      <Text style={styles.heading}>Pass benefits</Text>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
      {benefits.map(([title, path]) => <View key={title}
        style={{ width: '50%', flexDirection: 'row', gap: 6, paddingRight: 4, alignItems: 'center' }}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={path} stroke={styles.heading.color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        </Svg>
        <Text style={[styles.description, { flex: 1, fontSize: 13, fontWeight: '700' }]}>{title}</Text>
      </View>)}
    </View>
    <Text style={styles.description}>1080p is available on supported episodes. Picture in picture requires a supported device.</Text>
    {vipUntil ? <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: colors.coinGold + '50', paddingTop: 14 }}>
      <Text style={styles.description}>Activated</Text>
      <Text style={styles.heading}>{vipStartedAt ? new Date(vipStartedAt).toLocaleString() : 'Date unavailable'}</Text>
      <Text style={[styles.description, { marginTop: 8 }]}>Expires</Text>
      <Text style={styles.heading}>{new Date(vipUntil).toLocaleString()}</Text>
    </View> :
      products.filter(product => product.days).map(product => {
        const discount = active && product.offer;
        const item = discount || product;
        return <Pressable key={item.id} accessibilityRole="button" disabled={busy} onPress={() => select?.(item)}
          style={({ pressed }) => [styles.row, styles.plan, { opacity: pressed || busy ? 0.65 : 1 }]}>
          <View style={{ flex: 1 }}>
            {!!discount && <Text style={styles.offer}>NEW MEMBER OFFER</Text>}
            <Text style={[styles.title, styles.planText]}>{product.title} VIP</Text>
            <Text style={{ color: styles.offer.color }}>{product.days} days</Text>
            {!!discount && <>
              <Text style={styles.offer}>First week after signup</Text>
              <Text style={styles.timer}>Ends in {remainingTime(remaining)}</Text>
            </>}
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            {!!discount && <Text style={styles.oldPrice}>{'\u20b9' + product.price}</Text>}
            <Text style={styles.price}>{'\u20b9' + item.price.toLocaleString('en-IN')}</Text>
          </View>
        </Pressable>;
      })}
    {guest && <Text style={styles.description}>Choose a pass to sign in and continue.</Text>}
  </View>;
}

const useStyles = createThemeStyles(palette => StyleSheet.create({
  oldPrice: { color: palette.goldText, textDecorationLine: 'line-through', fontWeight: '700' },
  offer: { color: palette.goldText, fontSize: 12, fontWeight: '800', marginVertical: 3 },
  timer: { color: palette.goldDetail, fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 13 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: colors.coinGold,
    borderRadius: 20, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center',
    backgroundColor: colors.coinGold, borderColor: colors.coinHighlight, borderWidth: 1,
    borderRadius: 16, paddingVertical: 5, paddingHorizontal: 10 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  description: { color: palette.goldDetail, lineHeight: 20 },
  heading: { color: palette.goldText, fontSize: 16, fontWeight: '800' },
  planText: { color: palette.goldDetail },
  plan: { backgroundColor: palette.dark ? palette.panel : colors.coinHighlight, padding: 12, borderRadius: 12 },
  price: { backgroundColor: colors.coinGold, color: colors.ink, fontSize: 16, fontWeight: '900',
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
}));
