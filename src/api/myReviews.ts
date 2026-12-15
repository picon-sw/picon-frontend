import { client, type ApiResponse } from './client';

// ---- 내가 작성한 리뷰 (나의 활동) ----

export type ReviewServiceType = 'SHOOTING' | 'EDITING';

export const REVIEW_SERVICE_LABEL: Record<ReviewServiceType, string> = {
  SHOOTING: '촬영',
  EDITING: '편집',
};

export interface MyReview {
  reviewId: number;
  expertId: number;
  // 없으면 null
  expertNickname: string | null;
  // 전문가 프로필 사진 Pre-signed URL (10분 유효). 없으면 null
  profileImage: string | null;
  reservationId: number;
  requestId: number;
  serviceType: ReviewServiceType;
  // 1~5 정수
  rating: number;
  reviewContent: string | null;
  // 예전 데이터는 문자열이 아닌 값이 섞일 수 있어 화면에서 거름 (normalizeReviewTags)
  reviewTags: unknown;
  // 작성 일시 (UTC ISO 8601)
  createdAt: string;
}

export interface MyReviewPage {
  content: MyReview[];
  page: number;
  size: number;
  // 내가 작성한 리뷰 수 (마이페이지 reviewCount와 같은 값)
  totalElements: number;
  totalPages: number;
  last: boolean;
}

// 최신순. page는 0부터, size 1~100
export async function fetchMyReviews(page: number, size: number): Promise<MyReviewPage> {
  const { data } = await client.get<ApiResponse<MyReviewPage>>('/members/me/reviews', {
    params: { page, size },
  });
  if (!data.isSuccess || !data.result) throw new Error('작성한 리뷰 응답이 올바르지 않아요');
  return data.result;
}

// 문자열 태그만 (null · 배열 아님 · 빈 문자열 · 숫자 등은 제외)
export function normalizeReviewTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0);
}

// 닉네임이 없으면 '전문가' (연동 가이드 기준)
export function reviewExpertName(review: MyReview): string {
  return review.expertNickname?.trim() || '전문가';
}

const SEOUL_DATE_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// 서버 시각(UTC) → 한국 날짜 (예: 2026-11-26T15:30:00Z → 2026.11.27). 잘못된 값이면 빈 문자열
export function formatReviewDate(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  const parts = SEOUL_DATE_FORMAT.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}.${part('month')}.${part('day')}`;
}
