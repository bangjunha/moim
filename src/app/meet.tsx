import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { FriendSheet } from '@/components/FriendSheet';
import { AddRow, Avatar, Button, ButtonRow, Check, Gap, ListRow, Screen, SectionTitle, Title } from '@/components/ui';
import { useFriends, type Friend } from '@/lib/friends';
import { centroid, distance, formatDistance, type Spot } from '@/lib/geo';
import { searchNearby, type Place } from '@/lib/kakao';
import { colorFor, colors } from '@/lib/theme';

type Candidate = { place: Place; dists: number[]; max: number; sum: number };

/** "강남역 2호선", "강남역 신분당선" 같은 환승역을 하나로 */
const stationName = (name: string) => name.split(' ')[0];

async function findCandidates(spots: Spot[]): Promise<Candidate[]> {
  const center = centroid(spots);
  let stations = await searchNearby(center.lat, center.lng, 5000, 'SW8');
  if (!stations.length) stations = await searchNearby(center.lat, center.lng, 20000, 'SW8');

  const byName = new Map<string, Place>();
  for (const s of stations) if (!byName.has(stationName(s.name))) byName.set(stationName(s.name), s);

  return [...byName.values()]
    .map((place) => {
      const dists = spots.map((s) => distance(s, place));
      return { place, dists, max: Math.max(...dists), sum: dists.reduce((a, b) => a + b, 0) };
    })
    .sort((a, b) => a.max - b.max || a.sum - b.sum)
    .slice(0, 5);
}

export default function Meet() {
  const friends = useFriends();
  const [selected, setSelected] = useState<string[]>(() => friends.filter((f) => f.spot).map((f) => f.id));
  const [sheet, setSheet] = useState<{ friend: Friend | null; search: boolean } | null>(null);
  const [result, setResult] = useState<Candidate[] | null>(null);
  const [chosen, setChosen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const touchedSel = useRef(false);
  useEffect(() => {
    if (!touchedSel.current) setSelected(friends.filter((f) => f.spot).map((f) => f.id));
  }, [friends]);

  const going = friends.filter((f) => selected.includes(f.id) && f.spot);

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const list = await findCandidates(going.map((f) => f.spot!));
      if (!list.length) setError('근처에 지하철역이 없어요');
      else {
        setResult(list);
        setChosen(0);
      }
    } catch (e) {
      setError(e instanceof Error && e.message === 'NO_KEY' ? '카카오 API 키가 필요해요' : '역을 찾지 못했어요. 인터넷 연결을 확인해주세요');
    } finally {
      setBusy(false);
    }
  };

  const onRow = (f: Friend) => {
    if (!f.spot) return setSheet({ friend: f, search: true });
    touchedSel.current = true;
    setSelected((s) => (s.includes(f.id) ? s.filter((x) => x !== f.id) : [...s, f.id]));
  };

  /* ───── 결과 ───── */
  if (result) {
    const best = result[chosen];
    const max = best.max;
    return (
      <Screen
        onBack={() => setResult(null)}
        footer={
          <ButtonRow>
            <Button title="지도" type="secondary" onPress={() => Linking.openURL(best.place.url)} style={{ flex: 1 }} />
            <Button
              title="근처 맛집 보기"
              onPress={() =>
                router.push({ pathname: '/food', params: { lat: String(best.place.lat), lng: String(best.place.lng), label: stationName(best.place.name) } })
              }
              style={{ flex: 2 }}
            />
          </ButtonRow>
        }
      >
        <Title small={chosen === 0 ? '여기가 제일 공평해요' : '다른 후보'} sub={`제일 먼 사람도 ${formatDistance(max)}예요`}>
          {`${stationName(best.place.name)}에서\n만나요`}
        </Title>

        {going.map((f, i) => (
          <View key={f.id} style={styles.distRow}>
            <Avatar id={f.id} name={f.name} size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={styles.distHead}>
                <Text style={styles.distName}>{f.name}</Text>
                <Text style={styles.distValue}>{formatDistance(best.dists[i])}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${Math.max(4, (best.dists[i] / max) * 100)}%`, backgroundColor: colorFor(f.id) }]} />
              </View>
              <Text style={styles.from}>{f.spot?.label}에서</Text>
            </View>
          </View>
        ))}

        {result.length > 1 && (
          <>
            <Gap />
            <SectionTitle>다른 후보</SectionTitle>
            {result.map((c, i) =>
              i === chosen ? null : (
                <ListRow key={c.place.id} title={stationName(c.place.name)} sub={`제일 먼 사람 ${formatDistance(c.max)}`} onPress={() => setChosen(i)} chevron />
              ),
            )}
          </>
        )}
        <Text style={styles.note}>직선거리 기준이라 실제 이동 시간과는 다를 수 있어요</Text>
      </Screen>
    );
  }

  /* ───── 사람·위치 고르기 ───── */
  return (
    <Screen footer={<Button title={busy ? '찾는 중…' : going.length >= 2 ? `${going.length}명 중간 지점 찾기` : '중간 지점 찾기'} onPress={run} disabled={busy || going.length < 2} />}>
      <Title sub={error || '위치는 저장돼서 다음에도 쓸 수 있어요'}>누가 어디서 오나요?</Title>

      {friends.map((f) => (
        <ListRow
          key={f.id}
          title={f.name}
          sub={f.spot ? f.spot.label : '출발 위치 정하기'}
          subColor={f.spot ? undefined : colors.blue}
          left={<Avatar id={f.id} name={f.name} />}
          right={
            f.spot ? (
              <View style={styles.rightGroup}>
                <Pressable onPress={() => setSheet({ friend: f, search: true })} hitSlop={8}>
                  <Text style={styles.change}>변경</Text>
                </Pressable>
                <Check on={selected.includes(f.id)} />
              </View>
            ) : undefined
          }
          onPress={() => onRow(f)}
          chevron={!f.spot}
        />
      ))}
      <AddRow title="친구 추가" onPress={() => setSheet({ friend: null, search: false })} />

      <FriendSheet
        visible={!!sheet}
        friend={sheet?.friend ?? null}
        startWithSearch={sheet?.search}
        spotLabel="출발 위치"
        onClose={() => setSheet(null)}
        onSaved={(f) => {
          if (f.spot) setSelected((s) => (s.includes(f.id) ? s : [...s, f.id]));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rightGroup: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  change: { fontSize: 14, fontWeight: '600', color: colors.grey500 },
  distRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  distHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  distName: { fontSize: 16, fontWeight: '600', color: colors.grey900 },
  distValue: { fontSize: 16, fontWeight: '700', color: colors.grey900 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.grey100, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  from: { fontSize: 13, color: colors.grey500, marginTop: 6 },
  note: { fontSize: 13, color: colors.grey500, marginTop: 20 },
});
