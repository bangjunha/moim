import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colorFor, colors } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = Ionicons;

/* ───────── 화면 뼈대: 상단 뒤로가기 + 스크롤 본문 + 하단 고정 버튼 ───────── */

type ScreenProps = {
  children: ReactNode;
  footer?: ReactNode;
  /** 지정하면 뒤로가기(헤더·안드로이드 버튼)가 화면을 닫는 대신 이걸 실행 */
  onBack?: () => void;
  headerTitle?: string;
  headerRight?: ReactNode;
  scroll?: boolean;
  bg?: string;
  hideBack?: boolean;
};

export function Screen({ children, footer, onBack, headerTitle, headerRight, scroll = true, bg = colors.bg, hideBack }: ScreenProps) {
  useEffect(() => {
    if (!onBack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const back = () => (onBack ? onBack() : router.back());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {!hideBack ? (
            <Pressable onPress={back} hitSlop={12} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={26} color={colors.grey900} />
            </Pressable>
          ) : (
            <View style={styles.backBtn} />
          )}
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <View style={[styles.backBtn, { alignItems: 'flex-end' }]}>{headerRight}</View>
        </View>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.body, { flex: 1 }]}>{children}</View>
        )}
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children, sub, small }: { children: ReactNode; sub?: ReactNode; small?: ReactNode }) {
  return (
    <View style={styles.titleWrap}>
      {small ? <Text style={styles.titleSmall}>{small}</Text> : null}
      <Text style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.titleSub}>{sub}</Text> : null}
    </View>
  );
}

/* ───────── 버튼 ───────── */

type ButtonProps = {
  title: string;
  onPress: () => void;
  type?: 'primary' | 'secondary' | 'danger';
  size?: 'large' | 'medium' | 'small';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
};

export function Button({ title, onPress, type = 'primary', size = 'large', disabled, style, icon }: ButtonProps) {
  const bg = type === 'primary' ? colors.blue : type === 'danger' ? '#FEE8EA' : colors.grey100;
  const fg = type === 'primary' ? '#fff' : type === 'danger' ? colors.red : colors.grey700;
  const h = size === 'large' ? 56 : size === 'medium' ? 48 : 36;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, height: h, borderRadius: size === 'small' ? 10 : 16 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        disabled && (type === 'primary' ? { backgroundColor: colors.blueSoft } : { opacity: 0.4 }),
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={size === 'small' ? 16 : 19} color={disabled && type === 'primary' ? '#fff' : fg} style={{ marginRight: 6 }} />}
      <Text style={[styles.btnText, { color: fg, fontSize: size === 'small' ? 14 : 17 }]}>{title}</Text>
    </Pressable>
  );
}

/** 하단에 버튼 두 개 나란히 */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{children}</View>;
}

/* ───────── 리스트 ───────── */

type ListRowProps = {
  title: string;
  sub?: string;
  subColor?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  big?: boolean;
};

export function ListRow({ title, sub, subColor, left, right, onPress, onLongPress, chevron, big }: ListRowProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={({ pressed }) => [styles.row, big && { paddingVertical: 16 }, pressed && styles.rowPressed]}
    >
      {left && <View style={{ marginRight: 14 }}>{left}</View>}
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, big && { fontSize: 18 }]} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={[styles.rowSub, subColor ? { color: subColor } : null]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
      {chevron && <Ionicons name="chevron-forward" size={20} color={colors.grey400} style={{ marginLeft: 6 }} />}
    </Pressable>
  );
}

export function AddRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.blueSoft, marginRight: 14 }]}>
        <Ionicons name="add" size={22} color={colors.blue} />
      </View>
      <Text style={[styles.rowTitle, { color: colors.blue }]}>{title}</Text>
    </Pressable>
  );
}

export function Avatar({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const c = colorFor(id);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c + '22', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c, fontWeight: '700', fontSize: size * 0.4 }}>{(name.trim() || '?').slice(0, 1)}</Text>
    </View>
  );
}

export function IconBox({ name, color, bg, size = 44 }: { name: IconName; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

export function Check({ on }: { on: boolean }) {
  return <Ionicons name="checkmark-circle" size={26} color={on ? colors.blue : colors.grey200} />;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionTitleText}>{children}</Text>
      {right}
    </View>
  );
}

/** 섹션 사이 굵은 회색 띠 (좌우 끝까지) */
export function Gap() {
  return <View style={styles.gap} />;
}

/* ───────── 입력 ───────── */

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.grey400} {...props} style={[styles.field, style]} />;
}

export function Pill({ label, onPress, active, icon }: { label: string; onPress: () => void; active?: boolean; icon?: IconName }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.pill, active && { backgroundColor: colors.blueSoft }, pressed && { opacity: 0.7 }]}
    >
      {icon && <Ionicons name={icon} size={15} color={active ? colors.blue : colors.grey700} style={{ marginRight: 4 }} />}
      <Text style={[styles.pillText, active && { color: colors.blue }]}>{label}</Text>
      <Ionicons name="chevron-down" size={14} color={active ? colors.blue : colors.grey500} style={{ marginLeft: 3 }} />
    </Pressable>
  );
}

export function Segment<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segItem, on && styles.segOn]}>
            <Text style={[styles.segText, on && { color: colors.grey900 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────── 바텀시트 ───────── */

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** 시트 높이를 화면 대부분으로 (검색 목록 등) */
  tall?: boolean;
};

export function Sheet({ visible, onClose, title, children, footer, tall }: SheetProps) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(anim, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <View style={{ flex: 1 }} pointerEvents="box-none" />
        <Animated.View
          style={[
            styles.sheet,
            tall && { height: '88%' },
            { paddingBottom: Math.max(insets.bottom, 16), maxHeight: '92%' },
            { transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }] },
          ]}
        >
          <View style={styles.handle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          <ScrollView style={tall ? { flex: 1 } : { flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled" bounces={false}>
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: 24, paddingTop: 12 }}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 시트 안의 단일 선택 목록 */
export function OptionList<T extends string | number>({ options, value, onSelect }: { options: { value: T; label: string; sub?: string }[]; value: T; onSelect: (v: T) => void }) {
  return (
    <View>
      {options.map((o) => (
        <Pressable key={String(o.value)} onPress={() => onSelect(o.value)} style={({ pressed }) => [styles.option, pressed && styles.rowPressed]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.optionText, o.value === value && { color: colors.blue, fontWeight: '700' }]}>{o.label}</Text>
            {o.sub ? <Text style={styles.rowSub}>{o.sub}</Text> : null}
          </View>
          {o.value === value && <Ionicons name="checkmark" size={22} color={colors.blue} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', paddingLeft: 4 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: colors.grey900 },
  body: { paddingHorizontal: 24, paddingBottom: 32 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, backgroundColor: 'transparent' },
  titleWrap: { marginTop: 8, marginBottom: 28 },
  titleSmall: { fontSize: 15, fontWeight: '600', color: colors.blue, marginBottom: 8 },
  title: { fontSize: 26, lineHeight: 36, fontWeight: '700', color: colors.grey900, letterSpacing: -0.6 },
  titleSub: { fontSize: 16, lineHeight: 24, color: colors.grey600, marginTop: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontWeight: '600', letterSpacing: -0.3 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 14 },
  rowPressed: { backgroundColor: colors.grey50 },
  rowTitle: { fontSize: 17, fontWeight: '600', color: colors.grey900, letterSpacing: -0.3 },
  rowSub: { fontSize: 14, color: colors.grey600, marginTop: 3 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 6 },
  sectionTitleText: { fontSize: 15, fontWeight: '600', color: colors.grey600 },
  gap: { height: 12, backgroundColor: colors.grey100, marginHorizontal: -24, marginVertical: 20 },
  field: { height: 54, borderRadius: 14, paddingHorizontal: 16, fontSize: 17, color: colors.grey900, backgroundColor: colors.grey100 },
  pill: { flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.grey100, marginRight: 8 },
  pillText: { fontSize: 15, fontWeight: '600', color: colors.grey700 },
  segment: { flexDirection: 'row', backgroundColor: colors.grey100, borderRadius: 12, padding: 4 },
  segItem: { flex: 1, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segText: { fontSize: 15, fontWeight: '600', color: colors.grey500 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.grey200, marginBottom: 12 },
  sheetTitle: { fontSize: 22, fontWeight: '700', color: colors.grey900, paddingHorizontal: 24, marginBottom: 16, letterSpacing: -0.5 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 12 },
  optionText: { fontSize: 17, color: colors.grey900 },
});
