import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LocationSheet } from '@/components/LocationSearch';
import { Button, ButtonRow, Check, IconBox, ListRow, OptionList, Pill, Screen, Sheet, Title } from '@/components/ui';
import { formatDistance, KAKAO_KEY, searchNearby, type Place, type PlaceGroup } from '@/lib/kakao';
import { colors } from '@/lib/theme';

type Status = 'locating' | 'loading' | 'ready' | 'denied' | 'nokey' | 'error';
type SheetName = 'where' | 'group' | 'radius' | 'kind' | 'list' | null;

const RADII = [300, 500, 1000, 2000];

const shuffle = <T,>(arr: T[]) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default function Food() {
  // 어디서 만나 화면에서 넘어오면 그 역 기준
  const params = useLocalSearchParams<{ lat?: string; lng?: string; label?: string }>();
  const given = params.lat && params.lng ? { lat: Number(params.lat), lng: Number(params.lng) } : null;

  const [status, setStatus] = useState<Status>(KAKAO_KEY ? 'locating' : 'nokey');
  const [error, setError] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(given);
  const [where, setWhere] = useState(given ? (params.label ?? '선택한 곳') : '내 위치');
  const [radius, setRadius] = useState(500);
  const [group, setGroup] = useState<PlaceGroup>('FD6');
  const [places, setPlaces] = useState<Place[]>([]);
  const [kinds, setKinds] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [pick, setPick] = useState<Place | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const locate = useCallback(async () => {
    if (!KAKAO_KEY) return setStatus('nokey');
    setStatus('locating');
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') return setStatus('denied');
      const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setWhere('내 위치');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!given) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!coords || !KAKAO_KEY) return;
    let alive = true;
    setStatus('loading');
    setPick(null);
    searchNearby(coords.lat, coords.lng, radius, group)
      .then((list) => {
        if (!alive) return;
        setPlaces(list);
        setKinds([]);
        setExcluded([]);
        setStatus('ready');
      })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [coords, radius, group]);

  const kindCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of places) m.set(p.kind, (m.get(p.kind) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [places]);

  const inKind = useMemo(() => places.filter((p) => kinds.length === 0 || kinds.includes(p.kind)), [places, kinds]);
  const candidates = useMemo(() => inKind.filter((p) => !excluded.includes(p.id)), [inKind, excluded]);

  const roll = () => {
    if (!candidates.length || rolling) return;
    setPick(null);
    let delay = 45;
    const tick = () => {
      const p = candidates[Math.floor(Math.random() * candidates.length)];
      if (delay > 320) {
        setRolling(null);
        setPick(p);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return;
      }
      setRolling(p.name);
      Haptics.selectionAsync().catch(() => {});
      delay *= 1.13;
      timer.current = setTimeout(tick, delay);
    };
    tick();
  };

  const toLadder = () => {
    const names = shuffle(candidates)
      .slice(0, Math.min(6, candidates.length))
      .map((p) => p.name);
    router.push({ pathname: '/ladder', params: { results: JSON.stringify(names) } });
  };

  if (status === 'nokey') {
    return (
      <Screen>
        <Title sub={'developers.kakao.com 에서 앱을 만들고\nREST API 키를 복사한 다음, 카카오맵 사용 설정을 켜주세요.\n\n프로젝트의 .env.local 파일에\nEXPO_PUBLIC_KAKAO_REST_KEY=키\n를 넣고 앱을 다시 실행하면 돼요.'}>
          {'카카오 API 키가\n필요해요'}
        </Title>
      </Screen>
    );
  }

  if (status === 'denied' || status === 'error') {
    return (
      <Screen
        footer={
          status === 'denied' ? (
            <ButtonRow>
              <Button title="설정 열기" type="secondary" onPress={() => Linking.openSettings()} style={{ flex: 1 }} />
              <Button title="다시 시도" onPress={locate} style={{ flex: 1 }} />
            </ButtonRow>
          ) : (
            <Button title="다시 시도" onPress={locate} />
          )
        }
      >
        <Title sub={status === 'denied' ? '근처 가게를 찾으려면 위치 권한이 필요해요' : error}>
          {status === 'denied' ? '위치 권한을\n허용해주세요' : '가게를 불러오지\n못했어요'}
        </Title>
      </Screen>
    );
  }

  const ready = status === 'ready';
  const kindLabel = kinds.length === 0 ? '종류 전체' : kinds.length === 1 ? kinds[0] : `${kinds[0]} 외 ${kinds.length - 1}`;

  return (
    <Screen
      footer={
        <ButtonRow>
          <Button title="사다리로" type="secondary" onPress={toLadder} disabled={!ready || candidates.length < 2 || !!rolling} style={{ flex: 1 }} />
          <Button title={pick ? '다시 고르기' : '골라줘'} onPress={roll} disabled={!ready || !candidates.length || !!rolling} style={{ flex: 2 }} />
        </ButtonRow>
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pills} contentContainerStyle={{ paddingRight: 24 }}>
        <Pill icon="navigate" label={where} onPress={() => setSheet('where')} active={where !== '내 위치'} />
        <Pill label={group === 'FD6' ? '밥집' : '카페'} onPress={() => setSheet('group')} />
        <Pill label={formatDistance(radius)} onPress={() => setSheet('radius')} />
        {kindCounts.length > 1 && <Pill label={kindLabel} onPress={() => setSheet('kind')} active={kinds.length > 0} />}
      </ScrollView>

      <View style={styles.stage}>
        {!ready ? (
          <>
            <Title>{status === 'locating' ? '위치를\n확인하고 있어요' : '주변 가게를\n찾고 있어요'}</Title>
            <ActivityIndicator color={colors.blue} size="large" style={{ alignSelf: 'flex-start' }} />
          </>
        ) : rolling ? (
          <Title small="고르는 중">
            <Text style={{ color: colors.grey400 }}>{rolling}</Text>
          </Title>
        ) : pick ? (
          <>
            <Title small="오늘은 여기 어때요?" sub={`${pick.detail} · ${formatDistance(pick.distance)}`}>
              {pick.name}
            </Title>
            <View style={styles.pickCard}>
              <Text style={styles.address}>{pick.address}</Text>
              <ButtonRow>
                <Button title="지도 보기" icon="map" type="secondary" size="medium" onPress={() => Linking.openURL(pick.url)} style={{ flex: 1 }} />
                <Button
                  title="여기 말고"
                  icon="close"
                  type="secondary"
                  size="medium"
                  onPress={() => {
                    setExcluded((x) => [...x, pick.id]);
                    setPick(null);
                  }}
                  style={{ flex: 1 }}
                />
              </ButtonRow>
            </View>
          </>
        ) : candidates.length ? (
          <Title sub="조건은 위에서 바꿀 수 있어요">{`${where === '내 위치' ? '내 주변' : where} ${candidates.length}곳 중에\n골라드릴게요`}</Title>
        ) : (
          <Title sub="거리를 늘리거나 종류를 바꿔보세요">{'조건에 맞는 곳이\n없어요'}</Title>
        )}
      </View>

      {ready && (
        <ListRow
          title="후보 목록"
          sub={`${candidates.length}곳${excluded.length ? ` · ${excluded.length}곳 뺌` : ''}`}
          left={<IconBox name="list" color={colors.grey600} bg={colors.grey100} size={40} />}
          onPress={() => setSheet('list')}
          chevron
        />
      )}

      <LocationSheet
        visible={sheet === 'where'}
        title="어디 근처에서 찾을까요?"
        onClose={() => setSheet(null)}
        onPick={(s) => {
          setSheet(null);
          if (s.label === '현재 위치') {
            setWhere('내 위치');
          } else {
            setWhere(s.label);
          }
          setCoords({ lat: s.lat, lng: s.lng });
        }}
      />

      <Sheet visible={sheet === 'group'} onClose={() => setSheet(null)} title="뭘 찾을까요?">
        <OptionList
          options={[
            { value: 'FD6', label: '밥집' },
            { value: 'CE7', label: '카페' },
          ]}
          value={group}
          onSelect={(g) => {
            setGroup(g as PlaceGroup);
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet visible={sheet === 'radius'} onClose={() => setSheet(null)} title="얼마나 멀리까지?">
        <OptionList
          options={RADII.map((r) => ({ value: r, label: formatDistance(r), sub: `걸어서 약 ${Math.max(1, Math.round(r / 70))}분` }))}
          value={radius}
          onSelect={(r) => {
            setRadius(r);
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet visible={sheet === 'kind'} onClose={() => setSheet(null)} title="어떤 종류로?" footer={<Button title="확인" onPress={() => setSheet(null)} />}>
        <ListRow title="전체" right={<Check on={kinds.length === 0} />} onPress={() => setKinds([])} />
        {kindCounts.map(([k, n]) => (
          <ListRow
            key={k}
            title={k}
            sub={`${n}곳`}
            right={<Check on={kinds.includes(k)} />}
            onPress={() => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]))}
          />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'list'} onClose={() => setSheet(null)} title={`후보 ${candidates.length}곳`} tall footer={<Button title="확인" onPress={() => setSheet(null)} />}>
        <Text style={styles.listHint}>체크를 풀면 뽑기에서 빠져요</Text>
        {inKind.map((p) => {
          const on = !excluded.includes(p.id);
          return (
            <ListRow
              key={p.id}
              title={p.name}
              sub={`${p.detail} · ${formatDistance(p.distance)}`}
              right={
                <Pressable onPress={() => setExcluded((x) => (on ? [...x, p.id] : x.filter((i) => i !== p.id)))} hitSlop={10}>
                  <Check on={on} />
                </Pressable>
              }
              onPress={() => setExcluded((x) => (on ? [...x, p.id] : x.filter((i) => i !== p.id)))}
            />
          );
        })}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { marginHorizontal: -24, paddingLeft: 24, marginTop: 4, flexGrow: 0 },
  stage: { minHeight: 280, paddingTop: 28 },
  pickCard: { backgroundColor: colors.grey50, borderRadius: 20, padding: 16, marginTop: -8 },
  address: { fontSize: 15, color: colors.grey700, marginBottom: 14, lineHeight: 21 },
  listHint: { fontSize: 14, color: colors.grey500, marginBottom: 6 },
});
