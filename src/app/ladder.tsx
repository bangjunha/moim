import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Avatar, Button, ButtonRow, Gap, Icon, ListRow, Screen, SectionTitle, Title } from '@/components/ui';
import { useFriends } from '@/lib/friends';
import { colors, palette } from '@/lib/theme';

const ROWS = 10;
const ROW_H = 30;
const H = (ROWS + 1) * ROW_H;
const T = 4; // 선 두께
const MIN = 2;
const MAX = 8;

type Seg = { x1: number; y1: number; x2: number; y2: number };

const defaultResult = (i: number) => (i === 0 ? '당첨' : '꽝');

function parseResults(raw: unknown): string[] | null {
  if (typeof raw !== 'string') return null;
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.length >= MIN ? list.slice(0, MAX).map(String) : null;
  } catch {
    return null;
  }
}

function makeRungs(n: number): boolean[][] {
  const rungs = Array.from({ length: ROWS }, () => Array<boolean>(n - 1).fill(false));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < n - 1; c++) {
      if (c > 0 && rungs[r][c - 1]) continue; // 같은 높이에 붙은 가로줄 금지
      rungs[r][c] = Math.random() < 0.45;
    }
  }
  // 모든 칸 사이에 가로줄이 최소 1개
  for (let c = 0; c < n - 1; c++) {
    if (rungs.some((row) => row[c])) continue;
    const ok = rungs.map((_, r) => r).filter((r) => !rungs[r][c - 1] && !rungs[r][c + 1]);
    rungs[ok[Math.floor(Math.random() * ok.length)] ?? 0][c] = true;
  }
  return rungs;
}

function tracePath(start: number, rungs: boolean[][], n: number, colX: (c: number) => number) {
  const segs: Seg[] = [];
  let c = start;
  let y = 0;
  for (let r = 0; r < ROWS; r++) {
    const ry = (r + 1) * ROW_H;
    segs.push({ x1: colX(c), y1: y, x2: colX(c), y2: ry });
    y = ry;
    if (c > 0 && rungs[r][c - 1]) {
      segs.push({ x1: colX(c), y1: y, x2: colX(c - 1), y2: y });
      c -= 1;
    } else if (c < n - 1 && rungs[r][c]) {
      segs.push({ x1: colX(c), y1: y, x2: colX(c + 1), y2: y });
      c += 1;
    }
  }
  segs.push({ x1: colX(c), y1: y, x2: colX(c), y2: H });
  return { segs, end: c };
}

function Line({ s, color }: { s: Seg; color: string }) {
  const vertical = s.x1 === s.x2;
  return (
    <View
      style={{
        position: 'absolute',
        backgroundColor: color,
        borderRadius: T,
        left: vertical ? s.x1 - T / 2 : Math.min(s.x1, s.x2) - T / 2,
        top: vertical ? Math.min(s.y1, s.y2) - T / 2 : s.y1 - T / 2,
        width: vertical ? T : Math.abs(s.x2 - s.x1) + T,
        height: vertical ? Math.abs(s.y2 - s.y1) + T : T,
      }}
    />
  );
}

export default function Ladder() {
  const params = useLocalSearchParams<{ results?: string }>();
  const fromFood = parseResults(params.results);
  const friends = useFriends();
  const { width } = useWindowDimensions();
  const W = width - 48;

  const initialN = fromFood?.length ?? Math.min(MAX, Math.max(MIN, friends.length >= 2 ? friends.length : 4));
  const [players, setPlayers] = useState<string[]>(() =>
    Array.from({ length: initialN }, (_, i) => (friends.length >= 2 ? (friends[i]?.name ?? `${i + 1}번`) : `${i + 1}번`)),
  );
  const [results, setResults] = useState<string[]>(() => fromFood ?? Array.from({ length: initialN }, (_, i) => defaultResult(i)));
  const [playing, setPlaying] = useState(false);
  const [rungs, setRungs] = useState<boolean[][]>([]);
  const [revealed, setRevealed] = useState<Record<number, number>>({});
  const [active, setActive] = useState<{ player: number; step: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const n = players.length;
  const colX = (c: number) => (W * (c + 0.5)) / n;
  const paths = useMemo(
    () => (rungs.length ? players.map((_, i) => tracePath(i, rungs, n, colX)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rungs, n, W],
  );

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const setCount = (next: number) => {
    if (next < MIN || next > MAX) return;
    setPlayers((p) => Array.from({ length: next }, (_, i) => p[i] ?? `${i + 1}번`));
    setResults((r) => Array.from({ length: next }, (_, i) => r[i] ?? defaultResult(i)));
  };

  const start = () => {
    if (timer.current) clearInterval(timer.current);
    setRungs(makeRungs(n));
    setRevealed({});
    setActive(null);
    setPlaying(true);
  };

  const run = (player: number) => {
    if (active || revealed[player] !== undefined) return;
    const path = paths[player];
    setActive({ player, step: 0 });
    let step = 0;
    timer.current = setInterval(() => {
      step += 1;
      if (step >= path.segs.length) {
        if (timer.current) clearInterval(timer.current);
        setActive(null);
        setRevealed((r) => ({ ...r, [player]: path.end }));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return;
      }
      setActive({ player, step });
      Haptics.selectionAsync().catch(() => {});
    }, 45);
  };

  /* ───── 준비 ───── */
  if (!playing) {
    return (
      <Screen footer={<Button title="사다리 만들기" onPress={start} />}>
        <Title sub={fromFood ? `근처 가게 ${fromFood.length}곳을 결과에 넣어뒀어요` : '이름과 결과를 눌러서 바꿀 수 있어요'}>사다리 타기</Title>

        <View style={styles.countRow}>
          <Text style={styles.countLabel}>참가자</Text>
          <View style={styles.stepper}>
            <Pressable onPress={() => setCount(n - 1)} style={[styles.stepBtn, n <= MIN && { opacity: 0.3 }]} hitSlop={6}>
              <Icon name="remove" size={20} color={colors.grey700} />
            </Pressable>
            <Text style={styles.countText}>{n}명</Text>
            <Pressable onPress={() => setCount(n + 1)} style={[styles.stepBtn, n >= MAX && { opacity: 0.3 }]} hitSlop={6}>
              <Icon name="add" size={20} color={colors.grey700} />
            </Pressable>
          </View>
        </View>

        <Gap />
        <View style={styles.cols}>
          <Text style={[styles.colLabel, { flex: 1 }]}>이름</Text>
          <View style={{ width: 28 }} />
          <Text style={[styles.colLabel, { flex: 1 }]}>결과</Text>
        </View>
        {players.map((p, i) => (
          <View key={i} style={styles.pair}>
            <View style={[styles.inputWrap, { flex: 1 }]}>
              <View style={[styles.dot, { backgroundColor: palette[i % palette.length] }]} />
              <TextInput value={p} onChangeText={(t) => setPlayers((ps) => ps.map((x, j) => (j === i ? t : x)))} style={styles.input} selectTextOnFocus />
            </View>
            <Icon name="arrow-forward" size={16} color={colors.grey300} style={{ width: 28, textAlign: 'center' }} />
            <View style={[styles.inputWrap, { flex: 1 }]}>
              <TextInput value={results[i]} onChangeText={(t) => setResults((rs) => rs.map((x, j) => (j === i ? t : x)))} style={styles.input} selectTextOnFocus />
            </View>
          </View>
        ))}
      </Screen>
    );
  }

  /* ───── 플레이 ───── */
  const done = Object.keys(revealed).length;
  const ownerOf = Object.fromEntries(Object.entries(revealed).map(([p, end]) => [end, Number(p)]));

  return (
    <Screen
      onBack={() => setPlaying(false)}
      footer={
        <ButtonRow>
          <Button title="다시 만들기" type="secondary" onPress={start} disabled={!!active} style={{ flex: 1 }} />
          <Button
            title="한번에 보기"
            onPress={() => setRevealed(Object.fromEntries(paths.map((p, i) => [i, p.end])))}
            disabled={done === n || !!active}
            style={{ flex: 1 }}
          />
        </ButtonRow>
      }
    >
      <Title sub="한 명씩 눌러보세요">{'이름을 누르면\n내려가요'}</Title>

      <View style={styles.labels}>
        {players.map((p, i) => {
          const color = palette[i % palette.length];
          const isDone = revealed[i] !== undefined;
          return (
            <Pressable key={i} onPress={() => run(i)} style={[styles.labelBox, { width: W / n }]}>
              <View style={[styles.tag, { backgroundColor: isDone ? color : color + '1F' }]}>
                <Text style={[styles.tagText, { color: isDone ? '#fff' : color }]} numberOfLines={1}>
                  {p || `${i + 1}번`}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ width: W, height: H }}>
        {players.map((_, c) => (
          <Line key={`v${c}`} s={{ x1: colX(c), y1: 0, x2: colX(c), y2: H }} color={colors.grey200} />
        ))}
        {rungs.map((row, r) =>
          row.map((on, c) => (on ? <Line key={`h${r}-${c}`} s={{ x1: colX(c), y1: (r + 1) * ROW_H, x2: colX(c + 1), y2: (r + 1) * ROW_H }} color={colors.grey200} /> : null)),
        )}
        {Object.keys(revealed).map((k) => {
          const i = Number(k);
          return paths[i].segs.map((s, j) => <Line key={`p${i}-${j}`} s={s} color={palette[i % palette.length]} />);
        })}
        {active &&
          paths[active.player].segs.slice(0, active.step + 1).map((s, j) => <Line key={`a${j}`} s={s} color={palette[active.player % palette.length]} />)}
      </View>

      <View style={styles.labels}>
        {results.map((r, i) => {
          const owner = ownerOf[i];
          return (
            <View key={i} style={[styles.labelBox, { width: W / n }]}>
              <Text style={[styles.resultText, owner !== undefined && { color: palette[owner % palette.length] }]} numberOfLines={2}>
                {r || '-'}
              </Text>
            </View>
          );
        })}
      </View>

      {done > 0 && (
        <>
          <Gap />
          <SectionTitle>결과</SectionTitle>
          {Object.entries(revealed).map(([p, end]) => {
            const i = Number(p);
            const name = players[i] || `${i + 1}번`;
            return <ListRow key={p} title={name} left={<Avatar id={`ladder${i}`} name={name} size={36} />} right={<Text style={styles.resultValue}>{results[end] || '-'}</Text>} />;
          })}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  countLabel: { fontSize: 17, fontWeight: '600', color: colors.grey900 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.grey100, borderRadius: 12, padding: 4 },
  stepBtn: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 16, fontWeight: '700', color: colors.grey900, minWidth: 48, textAlign: 'center' },
  cols: { flexDirection: 'row', marginBottom: 8 },
  colLabel: { fontSize: 14, fontWeight: '600', color: colors.grey500 },
  pair: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 12, backgroundColor: colors.grey100, paddingHorizontal: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  input: { flex: 1, fontSize: 16, color: colors.grey900, paddingVertical: 0 },
  labels: { flexDirection: 'row', marginVertical: 10 },
  labelBox: { alignItems: 'center', paddingHorizontal: 2 },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 7, maxWidth: '100%' },
  tagText: { fontSize: 13, fontWeight: '700' },
  resultText: { fontSize: 13, fontWeight: '600', textAlign: 'center', color: colors.grey600 },
  resultValue: { fontSize: 16, fontWeight: '600', color: colors.grey900 },
});
