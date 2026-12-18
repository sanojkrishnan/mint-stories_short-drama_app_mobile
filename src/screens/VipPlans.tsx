import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Product } from '../services/rewards';
import { colors } from '../theme/colors';

// Keep the crown legible against both bright video frames and dark artwork.
export function VipBadge({ active = false }: { active?: boolean }) {
  return <View style={styles.badge}>
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path fill={colors.coinEdge} d="M2 6l5.5 4L12 3l4.5 7L22 6l-2 11H4zM4 19h16v2H4z" />
    </Svg>
    <Text style={styles.title}>{active ? 'VIP active' : 'VIP'}</Text>
  </View>;
}

type Props = { products: Product[]; vipUntil?: string | null; busy?: boolean;
  guest?: boolean; select: (product: Product) => void };

// Count down to the registration deadline even after returning from the background.
function remainingTime(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  const days = Math.floor(seconds / 86400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  return (days ? days + 'd ' : '') + clock;
}

// Render the same signed-in offers and expiry across the player and Rewards.
export function VipPlans({ products, vipUntil, busy, guest, select }: Props) {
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
      <Text style={styles.heading}>All series</Text>
    </View>
    <Text style={styles.description}>Watch in order without ads or Mint Coins. No automatic renewal.</Text>
    {vipUntil ? <Text style={styles.heading}>Active until {new Date(vipUntil).toLocaleString()}</Text> :
      products.filter(product => product.days).map(product => {
        const discount = active && product.offer;
        const item = discount || product;
        return <Pressable key={item.id} accessibilityRole="button" disabled={busy} onPress={() => select(item)}
          style={({ pressed }) => [styles.row, styles.plan, { opacity: pressed || busy ? 0.65 : 1 }]}>
          <View style={{ flex: 1 }}>
            {!!discount && <Text style={styles.offer}>NEW MEMBER OFFER</Text>}
            <Text style={styles.title}>{product.title} VIP</Text>
            <Text style={{ color: colors.coinEdge }}>{product.days} days</Text>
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

const styles = StyleSheet.create({
  oldPrice: { color: colors.coinEdge, textDecorationLine: 'line-through', fontWeight: '700' },
  offer: { color: colors.coinEdge, fontSize: 12, fontWeight: '800', marginVertical: 3 },
  timer: { color: colors.ink, fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 13 },
  card: { backgroundColor: colors.darkSurface, borderWidth: 1, borderColor: colors.coinGold,
    borderRadius: 20, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center',
    backgroundColor: colors.coinGold, borderColor: colors.coinHighlight, borderWidth: 1,
    borderRadius: 16, paddingVertical: 5, paddingHorizontal: 10 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  description: { color: colors.coinHighlight, lineHeight: 20 },
  heading: { color: colors.coinGold, fontSize: 16, fontWeight: '800' },
  plan: { backgroundColor: colors.coinHighlight, padding: 12, borderRadius: 12 },
  price: { backgroundColor: colors.coinGold, color: colors.ink, fontSize: 16, fontWeight: '900',
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
});
