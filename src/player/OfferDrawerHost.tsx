import { createContext, useContext, useLayoutEffect, useState, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

const DrawerContext = createContext<((drawer: ReactElement | null) => void) | null>(null);

// Keep the expanded list outside the swipeable episode without tracking page offsets.
export function OfferDrawerHost({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState<ReactElement | null>(null);
  return (
    <DrawerContext.Provider value={setDrawer}>
      {children}
      <View collapsable={false} pointerEvents="box-none" style={styles.layer}>
        {drawer}
      </View>
    </DrawerContext.Provider>
  );
}

// Keep the wallet and purchase callbacks owned by the current episode.
export function OfferDrawer({ children }: { children: ReactElement }) {
  const showDrawer = useContext(DrawerContext);
  if (!showDrawer) throw new Error('Missing offer drawer host.');

  // Remove the previous episode's offers before displaying the next page.
  useLayoutEffect(() => {
    showDrawer(children);
    return () => showDrawer(null);
  }, [children, showDrawer]);

  return null;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});

