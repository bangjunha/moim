import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { Spot } from '@/lib/geo';
import { KAKAO_KEY, searchKeyword, type Place } from '@/lib/kakao';
import { colors } from '@/lib/theme';
import { Field, IconBox, ListRow, Sheet } from './ui';

/** 장소 검색 + 현재 위치. 시트 안에 넣어서 씀 */
export function LocationSearch({ onPick, placeholder = '역, 동네, 장소 검색' }: { onPick: (s: Spot) => void; placeholder?: string }) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    const q = query.trim();
    if (!q) {
      setItems([]);
      setMsg('');
      return;
    }
    debounce.current = setTimeout(() => {
      setLoading(true);
      searchKeyword(q)
        .then((list) => {
          setItems(list);
          setMsg(list.length ? '' : '검색 결과가 없어요');
        })
        .catch((e) => setMsg(e instanceof Error && e.message === 'NO_KEY' ? '검색하려면 카카오 API 키가 필요해요' : '검색하지 못했어요'))
        .finally(() => setLoading(false));
    }, 300);
  }, [query]);

  const useCurrent = async () => {
    setMsg('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setMsg('위치 권한을 허용해주세요');
      setLoading(true);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      onPick({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: '현재 위치' });
    } catch {
      setMsg('현재 위치를 가져오지 못했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View>
      <Field value={query} onChangeText={setQuery} placeholder={placeholder} returnKeyType="search" autoFocus={!!KAKAO_KEY} />
      <View style={{ height: 8 }} />
      {!query.trim() && (
        <ListRow title="현재 위치" sub="지금 있는 곳으로 할게요" left={<IconBox name="navigate" color={colors.blue} bg={colors.blueSoft} size={40} />} onPress={useCurrent} />
      )}
      {loading && <ActivityIndicator color={colors.grey500} style={{ marginVertical: 12 }} />}
      {!!msg && <Text style={styles.msg}>{msg}</Text>}
      {items.map((p) => (
        <ListRow
          key={p.id}
          title={p.name}
          sub={p.address}
          left={<IconBox name="location" color={colors.grey600} bg={colors.grey100} size={40} />}
          onPress={() => onPick({ lat: p.lat, lng: p.lng, label: p.name })}
        />
      ))}
    </View>
  );
}

export function LocationSheet({ visible, title, onClose, onPick }: { visible: boolean; title: string; onClose: () => void; onPick: (s: Spot) => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} tall>
      {visible && <LocationSearch onPick={onPick} />}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  msg: { fontSize: 15, color: colors.grey600, paddingVertical: 12 },
});
