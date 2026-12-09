import { client, type ApiResponse } from './client';
import type { ExpertSpecialty, ExploreSpecialty } from './explore';

// 찜하기 (작가 프로필 하트)
// 성공하면 둘 다 200 + 공통 응답 (result 없음)

// 찜 추가. 이미 찜한 작가면 409 ALREADY_FAVORITED, 본인 프로필이면 400, 없는 작가면 404
export async function addFavorite(expertId: number) {
  await client.post<ApiResponse<undefined>>(`/experts/${expertId}/favorite`);
}

// 찜 해제. 찜하지 않은 작가여도 200 (이미 해제된 상태도 성공)
export async function removeFavorite(expertId: number) {
  await client.delete<ApiResponse<undefined>>(`/experts/${expertId}/favorite`);
}

// ---- 내 찜 목록 (마이페이지 → 찜한 전문가) ----

export interface FavoriteExpert {
  expertId: number;
  nickname: string;
  // 프로필 사진 (Pre-signed URL). 카드 큰 사진에는 쓰지 않음
  profileImage: string | null;
  // 카드 큰 사진 = 대표 포트폴리오 사진 (Pre-signed URL). 탭에 따라 다른 사진이 올 수 있고, 없으면 null
  representativeImage: string | null;
  introduction: string | null;
  // 탭과 상관없이 등록 분야 기본 가격 중 최솟값. 없으면 null
  startingPrice: number | null;
  rating: number;
  reviewCount: number;
  isFavorite: boolean;
  // 직접 등록한 중분류 사진 스타일
  photoStyles: { photoStyleId: number; name: string }[];
  // 이름 오름차순이라 겸업이면 EDITING이 먼저 옴 → 순서가 아니라 name으로 판단
  specialties: ExpertSpecialty[];
}

export interface FavoriteTabCounts {
  all: number;
  // 겸업 전문가는 촬영 · 편집에 각각 세어져서 shooting + editing ≠ all 일 수 있음
  shooting: number;
  editing: number;
}

export interface FavoriteExpertPage {
  content: FavoriteExpert[];
  page: number;
  size: number;
  // 현재 탭의 전체 수
  totalElements: number;
  totalPages: number;
  last: boolean;
  // 페이지 · 탭과 상관없이 전체 찜 기준
  tabCounts: FavoriteTabCounts;
}

export interface FavoriteExpertQuery {
  // 전체 탭은 생략
  specialty?: ExploreSpecialty;
  // 0부터 시작
  page: number;
  // 서버 기본값 10, 1~100
  size: number;
}

// 내가 찜한 전문가 목록 (최근 찜한 순)
export async function fetchMyFavorites(query: FavoriteExpertQuery) {
  const { data } = await client.get<ApiResponse<FavoriteExpertPage>>('/members/me/favorites', {
    params: query,
  });
  if (!data.result) throw new Error('찜 목록 응답이 비어 있습니다.');
  return data.result;
}
