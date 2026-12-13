/**
 * 카카오 로컬 API
 * 키는 .env.local 의 EXPO_PUBLIC_KAKAO_REST_KEY 에 넣으세요.
 * https://developers.kakao.com/docs/latest/ko/local/dev-guide
 */
export { formatDistance } from './geo';

export const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_KEY ?? '';

export type Place = {
  id: string;
  name: string;
  /** "음식점 > 한식 > 육류,고기" 에서 두 번째 단계 (예: 한식) */
  kind: string;
  /** 가장 구체적인 분류 (예: 육류,고기) */
  detail: string;
  distance: number;
  address: string;
  url: string;
  lat: number;
  lng: number;
};

export type PlaceGroup = 'FD6' | 'CE7' | 'SW8'; // 음식점 | 카페 | 지하철역

type KakaoDoc = {
  id: string;
  place_name: string;
  category_name: string;
  distance: string;
  road_address_name: string;
  address_name: string;
  place_url: string;
  x: string;
  y: string;
};

type KakaoResponse = { documents: KakaoDoc[]; meta: { is_end: boolean } };

function toPlace(d: KakaoDoc): Place {
  const parts = d.category_name.split('>').map((s) => s.trim());
  return {
    id: d.id,
    name: d.place_name,
    kind: parts[1] ?? parts[0] ?? '기타',
    detail: parts[parts.length - 1] ?? '',
    distance: Number(d.distance) || 0,
    address: d.road_address_name || d.address_name,
    url: d.place_url,
    lat: Number(d.y),
    lng: Number(d.x),
  };
}

async function get(path: string, params: Record<string, string>): Promise<KakaoResponse> {
  if (!KAKAO_KEY) throw new Error('NO_KEY');
  const res = await fetch(`https://dapi.kakao.com${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `KakaoAK ${KAKAO_KEY}` },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`카카오 API 오류 (${res.status}) ${body.slice(0, 120)}`);
  }
  return (await res.json()) as KakaoResponse;
}

/** 거리순으로 최대 45곳(15개 × 3페이지, 카카오 API 한도) */
export async function searchNearby(lat: number, lng: number, radius: number, group: PlaceGroup): Promise<Place[]> {
  const results: Place[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= 3; page++) {
    const data = await get('/v2/local/search/category.json', {
      category_group_code: group,
      x: String(lng),
      y: String(lat),
      radius: String(radius),
      sort: 'distance',
      size: '15',
      page: String(page),
    });
    for (const d of data.documents) {
      if (!seen.has(d.id)) {
        seen.add(d.id);
        results.push(toPlace(d));
      }
    }
    if (data.meta.is_end) break;
  }
  return results;
}

/** 장소·역 이름 검색 (예: "강남역", "홍대입구") */
export async function searchKeyword(query: string): Promise<Place[]> {
  const data = await get('/v2/local/search/keyword.json', { query, size: '10' });
  return data.documents.map(toPlace);
}
