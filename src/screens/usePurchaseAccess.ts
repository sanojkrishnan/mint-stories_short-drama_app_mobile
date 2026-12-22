import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Alert } from 'react-native';
import { useVip } from '../services/VipMembership';

// Route guest checkout attempts to Profile without loading the native store.
export function usePurchaseAccess() {
  const { profile } = useVip();
  const navigation = useNavigation<NavigationProp<{ Profile: undefined }>>();

  // Nested player navigation bubbles the Profile action to the main tabs.
  return function canPurchase(allowed = true) {
    if (profile?.type === 'registered' && allowed) return true;
    Alert.alert('Sign in required', 'Sign in or create an account to buy Mint Coins or get a VIP pass.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign in', onPress: () => navigation.navigate('Profile') },
    ]);
    return false;
  };
}
