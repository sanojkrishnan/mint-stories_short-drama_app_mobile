import { ErrorStrip } from '../loading/ErrorStrip';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import countries from './countries.json';

export type Country = typeof countries[number];
export const defaultCountry = countries.find(country => country.iso === 'IN')!;

// Pick a region by country name, abbreviation or international prefix.
export function CountrySelector({ country, select }: { country: Country; select: (value: Country) => void }) {
  const { text, surface } = usePalette();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = countries.filter(item =>
    (item.name + ' ' + item.iso + ' ' + item.dial).toLowerCase().includes(search));

  // Clear the filter before the next visit.
  function close() {
    setOpen(false);
    setQuery('');
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={'Country code, ' + country.name + ' ' + country.dial}
      onPress={() => setOpen(true)} style={{ justifyContent: 'center', paddingHorizontal: 12,
        borderRadius: 14, backgroundColor: colors.primary + '18' }}>
      <Text style={{ color: text, fontWeight: '700' }}>{country.iso} {country.dial} {'\u2304'}</Text>
    </Pressable>
    <Modal visible={open} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 20, backgroundColor: surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: text }}>Country code</Text>
          <Pressable onPress={close}><Text style={{ color: colors.primary, padding: 14 }}>Close</Text></Pressable>
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search country or code"
          placeholderTextColor={text + '99'} style={{ backgroundColor: text + '0D', color: text, padding: 16, borderRadius: 14 }} />
        <FlatList keyboardShouldPersistTaps="handled" data={matches} keyExtractor={item => item.iso}
          ListEmptyComponent={<Text style={{ color: text, padding: 16 }}>No matching country</Text>}
          renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => { select(item); close(); }}
            style={{ flexDirection: 'row', paddingVertical: 16, borderBottomWidth: 1, borderColor: text + '15' }}>
            <Text style={{ color: text, flex: 1 }}>{item.name}</Text>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{item.dial}</Text>
          </Pressable>} />
      </SafeAreaView>
      <ErrorStrip modal />
    </Modal>
  </>;
}
