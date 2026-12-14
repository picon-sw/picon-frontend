// 요청서에서 고르는 값 (촬영 종류 · 분위기 · 예산 · 희망 시간)
// TODO: API 명세에서 코드 값이 정해지면 라벨 대신 코드로 주고받기

export const BUDGETS = ['5만 원 이하', '5~10만 원', '10만 원 이상'] as const;
export type Budget = (typeof BUDGETS)[number];

// 촬영 종류: 대분류 > 중분류 > 소분류 (백엔드 사진 스타일 계층과 같은 이름)
// 요청서에는 소분류까지 골라야 함
export const SHOOT_CATEGORIES = {
  인물: {
    '프로필·증명': ['프로필', '증명사진', '화보', '바디프로필'],
    기념: ['졸업', '입학', '생일', '돌잔치', '만삭'],
    관계: ['커플', '우정', '가족사진', '웨딩'],
    일상: ['데일리', '여행', '거리', '카페'],
  },
  반려동물: {
    기념: ['생일', '기념촬영'],
    일상: ['데일리', '산책'],
  },
  제품: {
    '일반 제품': ['패션제품', '뷰티제품', '기타제품'],
    음식: ['음식사진'],
  },
  기타: {
    '풍경·건축': ['풍경사진', '건축사진'],
    '행사·활동': ['공연', '스포츠'],
  },
} as const satisfies Record<string, Record<string, readonly string[]>>;

export type ShootCategory = keyof typeof SHOOT_CATEGORIES;
export const SHOOT_CATEGORY_NAMES = Object.keys(SHOOT_CATEGORIES) as ShootCategory[];

export interface ShootKind {
  category: ShootCategory;
  // 중분류 (아직 안 골랐으면 null)
  subcategory: string | null;
  // 소분류 (아직 안 골랐으면 null)
  detail: string | null;
}

// 대분류에 속한 중분류 이름
export function shootSubcategories(category: ShootCategory): string[] {
  return Object.keys(SHOOT_CATEGORIES[category]);
}

// 중분류에 속한 소분류 이름 (중분류를 안 골랐거나 없는 이름이면 빈 배열)
export function shootDetails({ category, subcategory }: ShootKind): readonly string[] {
  if (!subcategory) return [];
  const groups: Record<string, readonly string[]> = SHOOT_CATEGORIES[category];
  return groups[subcategory] ?? [];
}

// 예: '인물 > 관계 > 우정'
export function formatShootKind({ category, subcategory, detail }: ShootKind): string {
  return [category, subcategory, detail].filter(Boolean).join(' > ');
}

export function isShootKindDone(kind: ShootKind | null): kind is ShootKind {
  if (!kind?.detail) return false;
  return shootDetails(kind).includes(kind.detail);
}

// AI가 고른 촬영 종류(이름, 대분류부터)를 지금 선택에 반영
// 같은 단계는 사용자가 고른 값 유지, 달라지는 단계부터 AI 값으로 바꾸고 그 아래는 비움
// AI가 null인 단계부터는 사용자가 고른 값 유지. 화면에 없는 이름이면 지금 선택 그대로
export function applyAiShootKind(current: ShootKind | null, names: string[]): ShootKind | null {
  const [category, subcategory = null, detail = null] = names;
  if (!SHOOT_CATEGORY_NAMES.includes(category as ShootCategory)) return current;
  const next: ShootKind = { category: category as ShootCategory, subcategory, detail };
  if (subcategory !== null && !shootSubcategories(next.category).includes(subcategory)) {
    return current;
  }
  if (detail !== null && !shootDetails(next).includes(detail)) return current;

  if (current?.category !== next.category) return next;
  if (subcategory === null) return current;
  if (current.subcategory !== subcategory) return next;
  if (detail === null) return current;
  return { ...current, detail };
}

export const MOODS = ['밝음', '자연스러움', '차분함', '세련됨', '몽환적', '개성적', '극적 표현'];
export const MAX_MOODS = 3;

// 희망 시간: 09:00 ~ 19:30, 30분 단위
export const TIME_SLOTS = Array.from({ length: 22 }, (_, index) => {
  const minutes = 9 * 60 + index * 30;
  const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
  return `${hour}:${minutes % 60 === 0 ? '00' : '30'}`;
});
