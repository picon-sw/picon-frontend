// 탐색 검색 필터 (일반검색 · 검색 결과 화면 공통)

export type ExploreFilterKey = 'field' | 'region' | 'price' | 'career';

// 선택한 값 목록. 하나만 고르는 필터도 배열(최대 1개)로 통일
export type ExploreFilters = Partial<Record<ExploreFilterKey, string[]>>;

interface ExploreFilterDefinition {
  key: ExploreFilterKey;
  label: string;
  options: string[];
  // true면 여러 개 선택 가능
  multiple?: boolean;
}

export const EXPLORE_FILTERS: ExploreFilterDefinition[] = [
  { key: 'field', label: '분야', options: ['촬영', '편집'] },
  // 지역은 시·군·구를 검색해서 고름 (선택지 목록 없음, RegionMultiPickerSheet)
  { key: 'region', label: '지역', options: [], multiple: true },
  {
    key: 'price',
    label: '가격',
    options: ['5만원 이하', '5~10만원', '10~15만원', '15~20만원', '20만원 이상'],
  },
  {
    key: 'career',
    label: '경력',
    options: ['1년 미만', '3년 미만', '5년 미만', '10년 미만', '10년 이상'],
  },
];

// ---- 지역 필터 (시·군·구) ----

// 서버가 받는 regionCodes 최대 개수 (넘으면 400)
export const REGION_FILTER_MAX = 20;

export interface RegionFilterItem {
  regionCode: number;
  // 화면 표시용 (예: 서울 마포구)
  label: string;
}

// URL에는 "코드:이름"으로 저장 (예: 1144000000:서울 마포구). 이름은 칩 · 요약 표시용
export function toRegionFilterValue({ regionCode, label }: RegionFilterItem): string {
  return `${regionCode}:${label}`;
}

// 형식이 맞지 않으면 null
export function parseRegionFilterValue(value: string): RegionFilterItem | null {
  const separator = value.indexOf(':');
  const code = value.slice(0, separator);
  const label = value.slice(separator + 1).trim();
  if (separator < 1 || !/^\d+$/.test(code) || !label) return null;
  return { regionCode: Number(code), label };
}

// 버튼 · 칩에 보여줄 이름 (지역은 "코드:이름"에서 이름만)
export function exploreFilterLabel(key: ExploreFilterKey, value: string): string {
  if (key !== 'region') return value;
  return parseRegionFilterValue(value)?.label ?? value;
}

// 지역 값: 형식이 맞는 것만, 같은 코드는 한 번만, 최대 개수까지 (고른 순서 유지)
function readRegionValues(values: string[]): string[] {
  const seen = new Set<number>();
  const result: string[] = [];
  for (const value of values) {
    const item = parseRegionFilterValue(value);
    if (!item || seen.has(item.regionCode)) continue;
    seen.add(item.regionCode);
    result.push(toRegionFilterValue(item));
    if (result.length === REGION_FILTER_MAX) break;
  }
  return result;
}

// URL(?region=1144000000:서울 마포구&price=...)에서 필터 읽기
// 선택지에 없는 값은 무시하고 선택지 순서로 정렬. 지역은 형식이 맞는 값만 고른 순서대로
// (예전 시·도 값 ?region=서울 은 형식이 달라 무시됨)
export function readExploreFilters(params: URLSearchParams): ExploreFilters {
  const filters: ExploreFilters = {};
  for (const { key, options, multiple } of EXPLORE_FILTERS) {
    const values = params.getAll(key);
    const selected =
      key === 'region'
        ? readRegionValues(values)
        : options.filter((option) => values.includes(option));
    if (selected.length > 0) filters[key] = multiple ? selected : selected.slice(0, 1);
  }
  return filters;
}

// 검색어 + 필터를 URL 쿼리 문자열로 (여러 개 선택한 필터는 같은 이름으로 반복)
export function toExploreSearchParams(filters: ExploreFilters, q?: string): URLSearchParams {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  for (const { key } of EXPLORE_FILTERS) {
    for (const value of filters[key] ?? []) params.append(key, value);
  }
  return params;
}
