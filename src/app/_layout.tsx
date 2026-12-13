import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      {/* 헤더는 각 화면의 <Screen> 컴포넌트가 직접 그림 */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="finger" options={{ animation: 'fade' }} />
      </Stack>
    </>
  );
}
