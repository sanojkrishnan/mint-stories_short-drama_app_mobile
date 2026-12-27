import { MintCoinLoader } from '../loading/MintCoinLoader';
import { showErrorAlert } from '../loading/useErrorAlert';
import { usePurchaseAccess } from './usePurchaseAccess';
import { useVip } from '../services/VipMembership';
import { VipPlans } from './VipPlans';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { getWallet, type Product, type Wallet } from '../services/rewards';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { MintCoin, mintAmount } from '../theme/MintCoin';

type Props = { coinsOnly?: boolean; vipOnly?: boolean; wallet: Wallet; text: string; busy: boolean; setBusy: (value: boolean) => void;
  confirmed: (wallet: Wallet) => void };

// Bind native checkout to the current account and wait for the server's grant.
async function purchase(wallet: Wallet, product: Product) {
  const apiKey = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  if (!apiKey) throw new Error('Store checkout is unavailable in this build.');
  const { default: Purchases } = await import('react-native-purchases');
  if (!await Purchases.isConfigured()) Purchases.configure({ apiKey, appUserID: wallet.userId });
  else if (await Purchases.getAppUserID() !== wallet.userId) await Purchases.logIn(wallet.userId);
  const [item] = await Purchases.getProducts([product.id], Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  if (item?.identifier !== product.id || item.currencyCode !== 'INR' || item.price !== product.price) {
    throw new Error('This offer is unavailable at the listed price.');
  }
  const before = await getWallet();
  if (!before.canPurchase || before.userId !== wallet.userId) throw new Error('Refresh your account before purchasing.');
  const available = before.products.some(entry => {
    const current = entry.offer ?? entry;
    return current.id === product.id && current.price === product.price;
  });
  if (!available || (product.days && before.vipUntil)) {
    throw new Error('This offer has changed. Reopen VIP to see the current price.');
  }
  await Purchases.purchaseStoreProduct(item);
  for (let attempt = 0; attempt < 10; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 1500));
    const next = await getWallet();
    if (next.userId !== wallet.userId) break;
    if (next.purchaseCount > before.purchaseCount) return next;
  }
  throw new Error('Awaiting confirmation. Check Rewards before buying again.');
}

// Share the same live catalogue between Rewards and the player.
export function StoreOffers({ coinsOnly, vipOnly, wallet, text, busy, setBusy, confirmed }: Props) {
  const { surface, goldText, dark, panel } = usePalette();
  const { update } = useVip();
  const canPurchase = usePurchaseAccess();
  const [pending, setPending] = useState<string>();

  // Disable wallet actions while the native purchase sheet is open.
  async function buy(product: Product) {
    if (busy || !canPurchase(wallet.canPurchase === true)) return;
    setBusy(true);
    setPending(product.id);
    try {
      const next = await purchase(wallet, product);
      confirmed(next);
      update(next);
    } catch (error) {
      showErrorAlert(error instanceof Error ? error.message : 'Check your balance in Rewards.');
    } finally { setPending(undefined); setBusy(false); }
  }

  // Show the exact term and full one-time charge for each offer.
  function offer(product: Product) {
    const label = mintAmount(product.coins ?? 0);
    return <Pressable accessibilityRole="button" key={product.id} disabled={busy} onPress={() => buy(product)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12,
        backgroundColor: dark ? panel : colors.coinHighlight, opacity: pending === product.id || pressed ? 0.65 : 1 })}>
      {pending === product.id && <MintCoinLoader compact />}
      <Text style={{ color: dark ? colors.coinHighlight : colors.ink, flex: 1, fontWeight: '900', fontSize: 15 }}>{label}</Text>
      <Text style={{ color: colors.ink, fontWeight: '900', fontSize: 16, backgroundColor: colors.coinGold,
        paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 }}>{'\u20b9' + product.price.toLocaleString('en-IN')}</Text>
    </Pressable>;
  }

  return <View style={{ gap: 12 }}>
    {!vipOnly && !wallet.vipUntil && <View style={{ backgroundColor: surface, borderColor: colors.coinGold,
      borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <MintCoin size={30} />
        <Text style={{ color: goldText, fontWeight: '800', fontSize: 18, flex: 1 }}>Buy Mint Coins</Text>
      </View>
      {wallet.products.filter(item => item.coins).map(offer)}
    </View>}
    {!coinsOnly && <VipPlans products={wallet.products} vipStartedAt={wallet.vipStartedAt} vipUntil={wallet.vipUntil} busy={busy} pending={pending} select={buy} />}
  </View>;
}
