import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Icon, IconBox, type IconName } from '@/components/ui';
import { useFriends } from '@/lib/friends';
import { colors } from '@/lib/theme';

const tools: { href: Href; icon: IconName; color: string; bg: string; title: string; desc: string }[] = [
  { href: '/food', icon: 'restaurant', color: '#F97316', bg: '#FFF1E6', title: '뭐 먹지', desc: '근처 맛집 중에 골라드려요' },
  { href: '/meet', icon: 'location', color: colors.blue, bg: colors.blueSoft, title: '어디서 만나', desc: '다 같이 가까운 역을 찾아요' },
  { href: '/finger', icon: 'hand-left', color: '#F04452', bg: '#FEE8EA', title: '누가 낼래', desc: '손가락 올리고 한 명 뽑기' },
  { href: '/dutch', icon: 'wallet', color: '#00B386', bg: '#E5F8F2', title: 'N빵', desc: '차수별, 거리별로 나눠요' },
  { href: '/ladder', icon: 'shuffle', color: '#8B5CF6', bg: '#F1ECFE', title: '사다리', desc: '순서, 벌칙, 메뉴 정하기' },
];

export default function Home() {
  const friends = useFriends();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.grey100 }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        <Text style={styles.brand}>정해줘</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>오늘은 뭘 정해볼까요?</Text>
          {tools.map((t) => (
            <Pressable key={t.title} onPress={() => router.push(t.href)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <IconBox name={t.icon} color={t.color} bg={t.bg} />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.rowTitle}>{t.title}</Text>
                <Text style={styles.rowSub}>{t.desc}</Text>
              </View>
              <Icon name="chevron-forward" size={20} color={colors.grey400} />
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => router.push('/friends')} style={({ pressed }) => [styles.card, styles.friendCard, pressed && { opacity: 0.9 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>자주 만나는 친구 {friends.length}명</Text>
            <Text style={styles.rowSub}>이름과 사는 곳을 저장해두면 편해요</Text>
          </View>
          <View style={styles.avatars}>
            {friends.slice(0, 4).map((f, i) => (
              <View key={f.id} style={{ marginLeft: i ? -10 : 0, borderWidth: 2, borderColor: '#fff', borderRadius: 20 }}>
                <Avatar id={f.id} name={f.name} size={32} />
              </View>
            ))}
          </View>
          <Icon name="chevron-forward" size={20} color={colors.grey400} style={{ marginLeft: 4 }} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 40 },
  brand: { fontSize: 22, fontWeight: '800', color: colors.grey900, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 16, letterSpacing: -0.5 },
  card: { backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 12 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.grey900, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, letterSpacing: -0.5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 16 },
  pressed: { backgroundColor: colors.grey50 },
  rowTitle: { fontSize: 17, fontWeight: '600', color: colors.grey900, letterSpacing: -0.3 },
  rowSub: { fontSize: 14, color: colors.grey600, marginTop: 3 },
  friendCard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20 },
  avatars: { flexDirection: 'row' },
});
