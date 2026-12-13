export const colors = {
  bg: '#FFFFFF',
  grey50: '#F9FAFB',
  grey100: '#F2F4F6',
  grey200: '#E5E8EB',
  grey300: '#D1D6DB',
  grey400: '#B0B8C1',
  grey500: '#8B95A1',
  grey600: '#6B7684',
  grey700: '#4E5968',
  grey800: '#333D4B',
  grey900: '#191F28',
  blue: '#3182F6',
  blueDark: '#1B64DA',
  blueSoft: '#E8F3FF',
  red: '#F04452',
};

/** 사람마다 다른 색 (아바타, 사다리, 손가락) */
export const palette = ['#3182F6', '#F04452', '#00B386', '#FFB400', '#8B5CF6', '#FF6B9A', '#14B8C4', '#F97316'];

export function colorFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
