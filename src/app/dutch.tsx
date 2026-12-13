import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { FriendSheet } from '@/components/FriendSheet';
import { LocationSearch } from '@/components/LocationSearch';
import {
  AddRow,
  Avatar,
  Button,
  ButtonRow,
  Check,
  Field,
  Gap,
  Icon,
  IconBox,
  ListRow,
  OptionList,
  Screen,
  SectionTitle,
  Segment,
  Sheet,
  Title,
} from '@/components/ui';
import { newId, useFriends, type Friend } from '@/lib/friends';
import { distance, formatDistance, type Spot } from '@/lib/geo';
import { colors, won } from '@/lib/theme';

type Mode = 'equal' | 'distance';
type Round = {
  id: string;
  title: string;
  amount: number;
  members: string[];
  mode: Mode;
  /** start: 같이 출발해서 각자 내림 (택시) / end: 각자 출발해서 같이 도착 (카풀) */
  anchorType: 'start' | 'end';
  anchor: Spot | null;
  /** 이번 결제에서만 쓰는 각자 위치. 없으면 친구에 저장된 위치 사용 */
  points: Record<string, Spot>;
};

const STORE_KEY = 'dutch:v2';
const UNITS = [1, 10, 100, 1000];

const makeRound = (n: number, members: string[]): Round => ({
  id: newId(),
  title: `${n}차`,
  amount: 0,
  members,
  mode: 'equal',
  anchorType: 'start',
  anchor: null,
  points: {},
});

const pointOf = (r: Round, f: Friend) => r.points[f.id] ?? f.spot ?? null;

/** 결제 하나를 사람별로 나눔 */
function split(r: Round, people: Friend[]) {
  const members = people.filter((p) => r.members.includes(p.id));
  const shares: Record<string, number> = {};
  const dists: Record<string, number | null> = {};
  if (!r.amount || !members.length) return { shares, dists, ok: false };

  if (r.mode === 'equal') {
    for (const m of members) shares[m.id] = r.amount / members.length;
    return { shares, dists, ok: true };
  }

  let total = 0;
  for (const m of members) {
    const p = pointOf(r, m);
    const d = r.anchor && p ? distance(r.anchor, p) : null;
    dists[m.id] = d;
    total += d ?? 0;
  }
  if (!total) return { shares, dists, ok: false };
  for (const m of members) shares[m.id] = (r.amount * (dists[m.id] ?? 0)) / total;
  return { shares, dists, ok: true };
}

export default function Dutch() {
  const friends = useFriends();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selected, setSelected] = useState<string[]>(() => friends.map((f) => f.id));
  const [rounds, setRounds] = useState<Round[]>([]);
  const [editingRound, setEditingRound] = useState<string | null>(null);
  const [friendSheet, setFriendSheet] = useState(false);
  const [unitSheet, setUnitSheet] = useState(false);
  const [unit, setUnit] = useState(100);
  const [account, setAccount] = useState('');
  const lastSelected = useRef<string[]>([]);
  const touchedSel = useRef(false);
  // 친구 목록이 늦게 불러와져도 기본은 전원 선택
  useEffect(() => {
    if (!touchedSel.current) setSelected(friends.map((f) => f.id));
  }, [friends]);

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY)
      .then((raw) => {
        if (!raw) return;
        const v = JSON.parse(raw) as { unit?: number; account?: string };
        if (v.unit && UNITS.includes(v.unit)) setUnit(v.unit);
        if (v.account) setAccount(v.account);
      })
      .catch(() => {});
  }, []);

  const saveSettings = (patch: { unit?: number; account?: string }) => {
    AsyncStorage.setItem(STORE_KEY, JSON.stringify({ unit, account, ...patch })).catch(() => {});
  };

  const people = friends.filter((f) => selected.includes(f.id));
  const splits = useMemo(() => Object.fromEntries(rounds.map((r) => [r.id, split(r, people)])), [rounds, people]);
  const total = rounds.reduce((s, r) => s + (splits[r.id]?.ok ? r.amount : 0), 0);

  const rows = people.map((p) => {
    let raw = 0;
    const joined: string[] = [];
    for (const r of rounds) {
      const v = splits[r.id]?.shares[p.id];
      if (v) {
        raw += v;
        joined.push(r.title);
      }
    }
    return { friend: p, pay: raw > 0 ? Math.ceil(raw / unit) * unit : 0, joined };
  });
  const collected = rows.reduce((s, r) => s + r.pay, 0);

  const toggle = (id: string) => {
    touchedSel.current = true;
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const goRounds = () => {
    if (!rounds.length) {
      const first = makeRound(1, selected);
      setRounds([first]);
      setTimeout(() => setEditingRound(first.id), 350);
    } else {
      // 사람 선택을 바꾸고 다시 왔으면: 빠진 사람은 빼고, 새로 고른 사람은 모든 결제에 넣음
      const added = selected.filter((id) => !lastSelected.current.includes(id));
      setRounds((rs) => rs.map((r) => ({ ...r, members: r.members.filter((m) => selected.includes(m)).concat(added) })));
    }
    lastSelected.current = selected;
    setStep(1);
  };

  const addRound = () => {
    const r = makeRound(rounds.length + 1, selected);
    setRounds((rs) => [...rs, r]);
    setEditingRound(r.id);
  };

  const share = () => {
    const lines = [`정산 총 ${won(total)}`, ''];
    for (const r of rounds) {
      if (!splits[r.id]?.ok) continue;
      lines.push(`${r.title} ${won(r.amount)} (${r.mode === 'distance' ? '거리 비례' : `${r.members.length}명`})`);
    }
    lines.push('');
    for (const r of rows) if (r.pay) lines.push(`${r.friend.name} ${won(r.pay)}`);
    if (account.trim()) lines.push('', account.trim());
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  const back = step === 0 ? undefined : () => setStep((s) => (s - 1) as 0 | 1);
  const round = rounds.find((r) => r.id === editingRound) ?? null;

  if (step === 0) {
    return (
      <Screen footer={<Button title={`다음${selected.length ? ` (${people.length}명)` : ''}`} onPress={goRounds} disabled={people.length < 2} />}>
        <Title sub="2명 이상 골라주세요">누구랑 같이 했나요?</Title>
        {friends.map((f) => (
          <ListRow key={f.id} title={f.name} left={<Avatar id={f.id} name={f.name} />} right={<Check on={selected.includes(f.id)} />} onPress={() => toggle(f.id)} />
        ))}
        <AddRow title="친구 추가" onPress={() => setFriendSheet(true)} />
        <FriendSheet visible={friendSheet} friend={null} onClose={() => setFriendSheet(false)} onSaved={(f) => setSelected((s) => [...s, f.id])} />
      </Screen>
    );
  }

  if (step === 1) {
    return (
      <Screen onBack={back} footer={<Button title={total ? `${won(total)} 정산하기` : '정산하기'} onPress={() => setStep(2)} disabled={!total} />}>
        <Title sub="1차, 2차, 택시비처럼 따로 나눠 넣어주세요">어디에 얼마 썼나요?</Title>
        {rounds.map((r) => {
          const s = splits[r.id];
          const sub = !r.amount
            ? '금액을 입력해주세요'
            : r.mode === 'distance'
              ? s?.ok
                ? `거리 비례 · ${r.members.length}명`
                : '위치를 정해주세요'
              : `똑같이 · ${r.members.length}명`;
          return (
            <ListRow
              key={r.id}
              big
              title={r.title}
              sub={sub}
              subColor={s?.ok ? undefined : colors.blue}
              left={<IconBox name={r.mode === 'distance' ? 'car' : 'receipt'} color={colors.grey600} bg={colors.grey100} />}
              right={<Text style={styles.amountRight}>{r.amount ? won(r.amount) : ''}</Text>}
              onPress={() => setEditingRound(r.id)}
              chevron
            />
          );
        })}
        <AddRow title="결제 추가" onPress={addRound} />

        <RoundSheet
          round={round}
          people={people}
          canDelete={rounds.length > 1}
          onClose={() => setEditingRound(null)}
          onChange={(next) => setRounds((rs) => rs.map((r) => (r.id === next.id ? next : r)))}
          onDelete={(id) => {
            setRounds((rs) => rs.filter((r) => r.id !== id));
            setEditingRound(null);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      onBack={back}
      footer={
        <ButtonRow>
          <Button title="처음으로" type="secondary" onPress={() => router.back()} style={{ flex: 1 }} />
          <Button title="카톡으로 보내기" onPress={share} style={{ flex: 2 }} />
        </ButtonRow>
      }
    >
      <Title small={`총 ${won(total)}`}>이렇게 보내주면 돼요</Title>
      {rows.map((r) => (
        <ListRow
          key={r.friend.id}
          title={r.friend.name}
          sub={r.joined.join(', ') || '낼 돈 없음'}
          left={<Avatar id={r.friend.id} name={r.friend.name} />}
          right={<Text style={styles.pay}>{won(r.pay)}</Text>}
        />
      ))}
      {collected > total && <Text style={styles.note}>올림해서 {won(collected - total)}이 남아요</Text>}

      <Gap />
      <ListRow title="올림 단위" right={<Text style={styles.valueRight}>{unit.toLocaleString()}원</Text>} onPress={() => setUnitSheet(true)} chevron />
      <View style={{ height: 12 }} />
      <Field
        value={account}
        onChangeText={(t) => {
          setAccount(t);
          saveSettings({ account: t });
        }}
        placeholder="받을 계좌 (선택)"
      />

      <Sheet visible={unitSheet} onClose={() => setUnitSheet(false)} title="몇 원 단위로 올릴까요?">
        <OptionList
          options={UNITS.map((u) => ({ value: u, label: u === 1 ? '올림 안 함' : `${u.toLocaleString()}원 단위` }))}
          value={unit}
          onSelect={(u) => {
            setUnit(u);
            saveSettings({ unit: u });
            setUnitSheet(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}

/* ───────── 결제 하나 편집 시트 ───────── */

type RoundSheetProps = {
  round: Round | null;
  people: Friend[];
  canDelete: boolean;
  onClose: () => void;
  onChange: (r: Round) => void;
  onDelete: (id: string) => void;
};

function RoundSheet({ round, people, canDelete, onClose, onChange, onDelete }: RoundSheetProps) {
  // 위치 고르는 중이면 'anchor' 또는 친구 id
  const [picking, setPicking] = useState<string | null>(null);
  const [last, setLast] = useState<Round | null>(round);
  useEffect(() => {
    if (round) setLast(round);
    else setPicking(null);
  }, [round]);

  const r = round ?? last;
  if (!r) return null;
  const set = (patch: Partial<Round>) => onChange({ ...r, ...patch });
  const s = split(r, people);
  const toggle = (id: string) => set({ members: r.members.includes(id) ? r.members.filter((m) => m !== id) : [...r.members, id] });

  const pickingName = picking === 'anchor' ? (r.anchorType === 'start' ? '같이 출발한 곳' : '같이 도착한 곳') : `${people.find((p) => p.id === picking)?.name ?? ''}${r.anchorType === 'start' ? '이(가) 내린 곳' : '이(가) 출발한 곳'}`;

  return (
    <Sheet
      visible={!!round}
      onClose={onClose}
      tall
      title={picking ? pickingName : undefined}
      footer={
        picking ? (
          <Button title="돌아가기" type="secondary" onPress={() => setPicking(null)} />
        ) : (
          <ButtonRow>
            {canDelete && <Button title="삭제" type="danger" onPress={() => onDelete(r.id)} style={{ flex: 1 }} />}
            <Button title="확인" onPress={onClose} style={{ flex: 2 }} />
          </ButtonRow>
        )
      }
    >
      {picking ? (
        <LocationSearch
          onPick={(spot) => {
            if (picking === 'anchor') set({ anchor: spot });
            else set({ points: { ...r.points, [picking]: spot } });
            setPicking(null);
          }}
        />
      ) : (
        <>
          <TextInput value={r.title} onChangeText={(title) => set({ title })} style={styles.roundTitle} placeholder="이름" />
          <View style={styles.amountRow}>
            <TextInput
              value={r.amount ? r.amount.toLocaleString('ko-KR') : ''}
              onChangeText={(t) => set({ amount: Number(t.replace(/[^0-9]/g, '')) || 0 })}
              placeholder="0"
              placeholderTextColor={colors.grey300}
              keyboardType="number-pad"
              style={styles.amountInput}
              autoFocus={!r.amount}
            />
            <Text style={styles.amountUnit}>원</Text>
          </View>

          <Segment
            options={[
              { value: 'equal', label: '똑같이' },
              { value: 'distance', label: '거리 비례' },
            ]}
            value={r.mode}
            onChange={(mode) => set({ mode })}
          />

          {r.mode === 'equal' ? (
            <>
              <View style={{ height: 20 }} />
              <SectionTitle>같이 낸 사람</SectionTitle>
              {people.map((p) => (
                <ListRow
                  key={p.id}
                  title={p.name}
                  left={<Avatar id={p.id} name={p.name} size={36} />}
                  right={
                    <View style={styles.rightGroup}>
                      {s.shares[p.id] ? <Text style={styles.share}>{won(s.shares[p.id])}</Text> : null}
                      <Check on={r.members.includes(p.id)} />
                    </View>
                  }
                  onPress={() => toggle(p.id)}
                />
              ))}
            </>
          ) : (
            <>
              <View style={{ height: 12 }} />
              <Segment
                options={[
                  { value: 'start', label: '같이 출발했어요' },
                  { value: 'end', label: '같이 도착했어요' },
                ]}
                value={r.anchorType}
                onChange={(anchorType) => set({ anchorType })}
              />
              <Text style={styles.hint}>
                {r.anchorType === 'start' ? '택시 타고 각자 집 앞에서 내릴 때처럼' : '카풀로 각자 집에서 타고 같은 곳에 갈 때처럼'}
              </Text>

              <ListRow
                title={r.anchor ? r.anchor.label : r.anchorType === 'start' ? '출발한 곳 선택' : '도착한 곳 선택'}
                sub={r.anchorType === 'start' ? '같이 출발한 곳' : '같이 도착한 곳'}
                subColor={r.anchor ? undefined : colors.blue}
                left={<IconBox name="flag" color={colors.blue} bg={colors.blueSoft} size={40} />}
                onPress={() => setPicking('anchor')}
                chevron
              />

              <View style={{ height: 12 }} />
              <SectionTitle>{r.anchorType === 'start' ? '각자 내린 곳' : '각자 출발한 곳'}</SectionTitle>
              {people.map((p) => {
                const on = r.members.includes(p.id);
                const pt = pointOf(r, p);
                const d = s.dists[p.id];
                return (
                  <ListRow
                    key={p.id}
                    title={p.name}
                    sub={on ? (pt ? `${pt.label}${d != null ? ` · ${formatDistance(d)}` : ''}` : '위치 선택') : '빠짐'}
                    subColor={on && !pt ? colors.blue : undefined}
                    left={
                      <Pressable onPress={() => toggle(p.id)} hitSlop={8}>
                        <Check on={on} />
                      </Pressable>
                    }
                    right={on && s.shares[p.id] ? <Text style={styles.share}>{won(s.shares[p.id])}</Text> : undefined}
                    onPress={on ? () => setPicking(p.id) : () => toggle(p.id)}
                    chevron={on}
                  />
                );
              })}
              <View style={styles.infoBox}>
                <Icon name="information-circle" size={18} color={colors.grey500} />
                <Text style={styles.infoText}>직선거리 비율로 나눠요. 친구한테 저장된 사는 곳이 있으면 자동으로 들어가요.</Text>
              </View>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  amountRight: { fontSize: 17, fontWeight: '700', color: colors.grey900 },
  valueRight: { fontSize: 16, color: colors.grey600 },
  pay: { fontSize: 18, fontWeight: '700', color: colors.grey900, letterSpacing: -0.3 },
  note: { fontSize: 14, color: colors.grey500, marginTop: 8 },
  roundTitle: { fontSize: 16, fontWeight: '600', color: colors.grey600, paddingVertical: 4 },
  amountRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  amountInput: { flex: 1, fontSize: 34, fontWeight: '700', color: colors.grey900, letterSpacing: -1, paddingVertical: 4 },
  amountUnit: { fontSize: 28, fontWeight: '700', color: colors.grey900, marginLeft: 4 },
  rightGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  share: { fontSize: 15, fontWeight: '600', color: colors.grey700 },
  hint: { fontSize: 14, color: colors.grey500, marginTop: 10, marginBottom: 8 },
  infoBox: { flexDirection: 'row', gap: 6, backgroundColor: colors.grey50, borderRadius: 12, padding: 12, marginTop: 12 },
  infoText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.grey600 },
});
