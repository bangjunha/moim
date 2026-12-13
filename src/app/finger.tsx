import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui';
import { palette } from '@/lib/theme';

type Finger = { x: number; y: number; color: string };
type Phase = 'waiting' | 'counting' | 'done';

const SIZE = 96;
const COUNTDOWN = 3;

export default function FingerRoulette() {
  const insets = useSafeAreaInsets();
  const [fingers, setFingers] = useState<Record<string, Finger>>({});
  const [phase, setPhase] = useState<Phase>('waiting');
  const [left, setLeft] = useState(COUNTDOWN);
  const [winner, setWinner] = useState<string | null>(null);

  const fingersRef = useRef(fingers);
  fingersRef.current = fingers;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const colorIdx = useRef(0);
  const origin = useRef({ x: 0, y: 0 });
  const boxRef = useRef<ComponentRef<typeof View>>(null);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const ids = Object.keys(fingers);
  const idsKey = ids.sort().join(',');

  // 손가락 구성이 바뀔 때마다 카운트다운을 처음부터 다시 시작
  useEffect(() => {
    if (phase === 'done') {
      if (ids.length === 0) {
        setPhase('waiting');
        setWinner(null);
      }
      return;
    }
    if (ids.length < 2) {
      setPhase('waiting');
      return;
    }
    setPhase('counting');
    setLeft(COUNTDOWN);
    let remain = COUNTDOWN;
    const timer = setInterval(() => {
      remain -= 1;
      if (remain > 0) {
        setLeft(remain);
        Haptics.selectionAsync().catch(() => {});
        return;
      }
      clearInterval(timer);
      const current = Object.keys(fingersRef.current);
      if (current.length < 2) return;
      const pick = current[Math.floor(Math.random() * current.length)];
      setWinner(pick);
      setPhase('done');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, phase === 'done']);

  const update = (e: GestureResponderEvent) => {
    const touches = e.nativeEvent.touches;
    setFingers((prev) => {
      const next = { ...prev };
      for (const t of touches) {
        const id = String(t.identifier);
        const x = t.pageX - origin.current.x;
        const y = t.pageY - origin.current.y;
        if (next[id]) {
          next[id] = { ...next[id], x, y };
        } else if (phaseRef.current !== 'done') {
          // 결과가 나온 뒤에 새로 올린 손가락은 무시
          next[id] = { x, y, color: palette[colorIdx.current++ % palette.length] };
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      }
      return next;
    });
  };

  const remove = (e: GestureResponderEvent) => {
    const gone = e.nativeEvent.changedTouches.map((t) => String(t.identifier));
    setFingers((prev) => {
      const next = { ...prev };
      for (const id of gone) delete next[id];
      return next;
    });
  };

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] });

  let message = '다 같이 손가락 올려';
  if (phase === 'counting') message = `${left}`;
  if (phase === 'waiting' && ids.length === 1) message = '한 명 더';
  if (phase === 'done') message = '너야';

  return (
    <View
      ref={boxRef}
      style={styles.box}
      onLayout={() => boxRef.current?.measureInWindow((x, y) => (origin.current = { x, y }))}
      onTouchStart={update}
      onTouchMove={update}
      onTouchEnd={remove}
      onTouchCancel={remove}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.center}>
          <Text style={[styles.msg, phase === 'counting' && styles.count]}>{message}</Text>
          {phase === 'waiting' && ids.length === 0 && <Text style={styles.hint}>3초 버티면 한 명 걸림</Text>}
        </View>

        {Object.entries(fingers).map(([id, f]) => {
          const isWinner = winner === id;
          const dim = phase === 'done' && !isWinner;
          return (
            <Animated.View
              key={id}
              style={[
                styles.circle,
                {
                  left: f.x - SIZE / 2,
                  top: f.y - SIZE / 2,
                  borderColor: f.color,
                  backgroundColor: f.color + '33',
                  opacity: dim ? 0.15 : 1,
                  transform: [{ scale: phase === 'done' ? (isWinner ? 1.6 : 0.8) : scale }],
                },
                isWinner && { backgroundColor: f.color },
              ]}
            />
          );
        })}
      </View>

      <Pressable onPress={() => router.back()} style={[styles.back, { top: insets.top + 8 }]} hitSlop={12}>
        <Icon name="chevron-back" size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: '#191F28' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 32 },
  msg: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', textAlign: 'center', letterSpacing: -0.6 },
  count: { fontSize: 96, fontWeight: '900', opacity: 0.25 },
  hint: { color: '#8B95A1', fontSize: 14, marginTop: 10 },
  circle: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 6 },
  back: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff1A', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#fff', fontSize: 22, fontWeight: '700' },
});
