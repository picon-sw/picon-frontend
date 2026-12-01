import { client, type ApiResponse } from './client';

// 촬영 지역 (시·군·구 검색 + 상세 주소)

// 검색 결과 한 줄: 시·군·구와 그 지역에서 활동 중인 전문가 수
export interface Region {
  // 시·군·구 코드 (작가 추천 조회 · 요청서 보내기에서 사용)
  regionCode: number;
  // 짧은 시·도 이름 (예: 서울)
  sido: string;
  // 시·군·구가 없는 지역(세종)은 빈 문자열
  sigungu: string;
  // 검색에 노출되는 전문가 중 이 지역을 활동 지역으로 등록한 수 (일정·요청 가능 여부는 반영 안 됨)
  activeExpertCount: number;
}

// 요청서에 담는 촬영 지역 (상세 주소는 작가에게 전달됨)
export interface ShootLocation {
  // 지역 검색으로 고른 경우에만 있음
  // TODO: 작가 지역으로 바로 의뢰(ExpertRegionSheet)도 API 연동 때 코드 받기
  regionCode?: number;
  sido: string;
  sigungu: string;
  detail: string;
}

// 검색 결과에 보여 줄 지역 (예: 서울 마포구)
export function formatRegion({ sido, sigungu }: Pick<Region, 'sido' | 'sigungu'>): string {
  return sigungu ? `${sido} ${sigungu}` : sido;
}

// 요청서 · 요약에 보여 줄 촬영 지역 (예: 마포구 경의선책거리)
export function formatLocation({ sido, sigungu, detail }: ShootLocation): string {
  return `${sigungu || sido} ${detail}`;
}

// 서버의 시·도 이름 → 화면에 보여 줄 짧은 이름
const SHORT_SIDO_NAMES: Record<string, string> = {
  서울특별시: '서울',
  부산광역시: '부산',
  대구광역시: '대구',
  인천광역시: '인천',
  대전광역시: '대전',
  울산광역시: '울산',
  세종특별자치시: '세종',
  경기도: '경기',
  강원특별자치도: '강원',
  충청북도: '충북',
  충청남도: '충남',
  전북특별자치도: '전북',
  전남광주통합특별시: '전남광주',
  경상북도: '경북',
  경상남도: '경남',
  제주특별자치도: '제주',
};

// 예: 서울특별시 → 서울 (표에 없는 이름은 그대로)
export function toShortSido(firstDepth: string): string {
  return SHORT_SIDO_NAMES[firstDepth] ?? firstDepth;
}

// 서버 지역 이름을 짧게 (예: 서울특별시 마포구 → 서울 마포구, 세종특별자치시 → 세종)
export function shortenRegionName(name: string): string {
  const [firstDepth, ...rest] = name.split(' ');
  return [toShortSido(firstDepth), ...rest].join(' ');
}

// 서버 검색어 길이 제한 (넘으면 400)
export const REGION_KEYWORD_MAX_LENGTH = 20;

interface RegionResponse {
  regionCode: number;
  // 시·도 (예: 서울특별시)
  firstDepth: string;
  // 시·군·구 (예: 마포구). 시·군·구가 없는 시·도(세종 등)는 null
  secondDepth: string | null;
  expertCount: number;
}

// 검색어가 시·도나 시·군·구 이름에 포함된 지역 (서버는 띄어쓰기·별칭을 따로 처리하지 않음)
// 서버는 지역 코드순으로 주므로, 시·군·구 이름이 검색어로 시작하는 것 → 포함하는 것 → 나머지 순,
// 같은 순위 안에서는 가나다순으로 정렬
export async function searchRegions(q: string): Promise<Region[]> {
  const keyword = q.trim();
  if (!keyword) return [];

  const { data } = await client.get<ApiResponse<RegionResponse[]>>('/regions', {
    params: { keyword },
  });
  if (!data.result) throw new Error('지역 목록 응답이 비어 있습니다.');

  const rankOf = ({ sigungu }: Region) => {
    if (sigungu.startsWith(keyword)) return 0;
    if (sigungu.includes(keyword)) return 1;
    return 2;
  };

  return data.result
    .map(({ regionCode, firstDepth, secondDepth, expertCount }) => ({
      regionCode,
      sido: toShortSido(firstDepth),
      sigungu: secondDepth ?? '',
      activeExpertCount: expertCount,
    }))
    .sort((a, b) => rankOf(a) - rankOf(b) || formatRegion(a).localeCompare(formatRegion(b), 'ko'));
}
