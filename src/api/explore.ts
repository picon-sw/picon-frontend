import { client, type ApiResponse } from './client';

// 전문 분야. 탐색 화면은 촬영·편집 탭에 따라 항상 둘 중 하나를 보냄
// (생략하면 서버가 둘을 섞어서 줌)
export type ExploreSpecialty = 'SHOOTING' | 'EDITING';

export const SPECIALTY_LABEL: Record<ExploreSpecialty, string> = {
  SHOOTING: '촬영',
  EDITING: '편집',
};

export interface PortfolioImage {
  imageId: number;
  expertId: number;
  // "서하"처럼 닉네임만 옴
  expertNickname: string;
  // S3 Pre-signed URL (10분 유효). 저장해 두지 말고 화면에 바로 사용
  imageUrl: string;
  specialty: ExploreSpecialty;
  // 작가 프로필 사진 (Pre-signed URL). 없으면 null
  expertProfileImageUrl: string | null;
}

export interface PortfolioImagePage {
  content: PortfolioImage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  // 마지막 페이지면 true
  last: boolean;
}

export interface PortfolioImageQuery {
  specialty: ExploreSpecialty;
  // 0부터 시작
  page: number;
  // 서버 기본값 10, 최댓값 100
  size: number;
  // 사진 스타일 중분류 · 소분류 ID 하나 (대분류 · 여러 개는 400). 생략하면 전체
  // 사진 한 장이 아니라 그 사진을 올린 작가의 사진 스타일로 걸러짐
  photoStyleId?: number;
}

// 탐색 메인 포트폴리오 이미지 목록 (최신 등록순)
export async function fetchPortfolioImages(query: PortfolioImageQuery) {
  const { data } = await client.get<ApiResponse<PortfolioImagePage>>('/portfolio-images', {
    params: query,
  });
  if (!data.result) throw new Error('포트폴리오 이미지 목록 응답이 비어 있습니다.');
  return data.result;
}

// ---- 전문가 목록 (탐색 검색 결과) ----

// 서버가 지원하는 정렬. 생략하면 rating
// rating: 평점 → 리뷰 수 → 전문가 id 내림차순 / latest: 전문가 등록 최신순
// TODO: 리뷰 많은순(reviewCount)은 백엔드 미지원 (보내면 400)
export type ExpertSort = 'rating' | 'latest';

export interface ExpertSpecialty {
  name: ExploreSpecialty;
  // 이 분야의 기본 가격 (원)
  basePrice: number;
}

export interface ExpertSummary {
  expertId: number;
  // "서하"처럼 닉네임만 옴
  nickname: string;
  // Pre-signed URL (10분 유효). 저장해 두지 말고 화면에 바로 사용
  profileImage: string | null;
  // 대표 포트폴리오 사진. 검색 분야의 최신 이미지 → 없으면 전체 분야 최신 → 없으면 null
  representativeImage: string | null;
  introduction: string | null;
  specialties: ExpertSpecialty[];
  // 지역 코드 오름차순 (첫 번째가 대표 활동 지역이라는 뜻은 아님)
  regions: { regionCode: number; name: string }[];
  // 전문가가 등록한 사진 스타일 (백엔드 #70). 개발 서버 배포 확인 전이라 안 올 수도 있게 둠
  photoStyles?: { photoStyleId: number; name: string }[];
  careerYears: number;
  rating: number;
  reviewCount: number;
  isFavorite: boolean;
}

export interface ExpertPage {
  content: ExpertSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

// 값이 없는 조건은 보내지 않음
export interface ExpertSearchQuery {
  // 닉네임 · 소개글 · 사진 스타일 이름(소분류명이면 부모 중분류 등록 전문가 포함) ·
  // 활동 지역의 시·도 · 시·군·구 이름에서 찾음 (예: 강남, 서울. '서울 강남'처럼 합친 말 · 강남역 같은 별칭은 못 찾음)
  keyword?: string;
  specialty?: ExploreSpecialty;
  // 시·군·구 코드 (OR 조회, 최대 20개). 시·도 코드는 하위 지역으로 펼쳐 주지 않음
  regionCodes?: number[];
  // 경계값 포함. 분야를 안 고르면 촬영·편집 중 한 분야의 기본 가격이 맞으면 조회됨
  minPrice?: number;
  maxPrice?: number;
  // 경계값 포함 (예: 최소 2 · 최대 4 → 경력 2~4년)
  minCareerYears?: number;
  maxCareerYears?: number;
  sort: ExpertSort;
  // 0부터 시작
  page: number;
  // 서버 기본값 10, 최댓값 100
  size: number;
}

// 검색어 · 필터 조건에 맞는 전문가 목록
export async function fetchExperts(query: ExpertSearchQuery) {
  const { data } = await client.get<ApiResponse<ExpertPage>>('/experts', {
    params: query,
    // 배열은 같은 키 반복으로 (regionCodes=1&regionCodes=2). 대괄호 표기(regionCodes[]=)는 서버가 400
    paramsSerializer: { indexes: null },
  });
  if (!data.result) throw new Error('전문가 목록 응답이 비어 있습니다.');
  return data.result;
}

// ---- 취향 맞춤 전문가 추천 (홈) ----

export const RECOMMENDED_EXPERTS_QUERY_KEY = ['experts', 'recommendations'];

// 온보딩에서 고른 필요한 도움(촬영 · 편집 · 둘 다)에 맞는 전문가를 평점순으로 (size 1~20, 없으면 [])
export async function fetchRecommendedExperts(size: number) {
  const { data } = await client.get<ApiResponse<ExpertSummary[]>>('/experts/recommendations', {
    params: { size },
  });
  if (!data.result) throw new Error('추천 전문가 응답이 비어 있습니다.');
  return data.result;
}

// ---- 전문가 상세 정보 (작가 프로필) ----

export interface ExpertDetail {
  // 탐색 메인 · 전문가 목록의 expertId와 같은 값
  expertId: number;
  nickname: string;
  // Pre-signed URL (10분 유효). 없으면 null
  profileImage: string | null;
  introduction: string | null;
  careerYears: number;
  specialties: ExpertSpecialty[];
  // 지역 코드 오름차순 (첫 번째가 대표 활동 지역이라는 뜻은 아님)
  regions: { regionCode: number; name: string }[];
  photoStyles: { photoStyleId: number; name: string }[];
  // 평균 평점 · 리뷰 수 · AI 리뷰 요약은 이 API에서만 옴 (리뷰 목록 API에는 없음)
  rating: number;
  reviewCount: number;
  // 아직 요약이 없으면 null
  reviewSummary: string | null;
  // 현재 로그인한 회원의 찜 여부 (작가 프로필 하트의 처음 상태)
  isFavorite: boolean;
}

// 작가 프로필 상단 정보. 없거나 조회할 수 없는 작가는 404, 잘못된 id(0 · 음수 등)는 400
export async function fetchExpertDetail(expertId: number) {
  const { data } = await client.get<ApiResponse<ExpertDetail>>(`/experts/${expertId}`);
  if (!data.result) throw new Error('전문가 상세 정보 응답이 비어 있습니다.');
  return data.result;
}

// ---- 전문가 포트폴리오 목록 (작가 프로필) ----

export interface ExpertPortfolioImage {
  // 탐색 메인(/portfolio-images)의 imageId와 같은 값
  imageId: number;
  // Pre-signed URL (10분 유효). 저장해 두지 말고 화면에 바로 사용
  imageUrl: string;
  specialty: ExploreSpecialty;
  createdAt: string;
}

export interface ExpertPortfolioPage {
  content: ExpertPortfolioImage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ExpertPortfolioQuery {
  // 0부터 시작
  page: number;
  // 서버 기본값 10, 최댓값 100
  size: number;
}

// 작가의 포트폴리오 사진 (등록 최신순). specialty를 보내지 않아 촬영·편집 전체
export async function fetchExpertPortfolio(expertId: number, query: ExpertPortfolioQuery) {
  const { data } = await client.get<ApiResponse<ExpertPortfolioPage>>(
    `/experts/${expertId}/images`,
    { params: query },
  );
  if (!data.result) throw new Error('포트폴리오 목록 응답이 비어 있습니다.');
  return data.result;
}

// ---- 전문가 리뷰 목록 (작가 프로필 리뷰 탭) ----

// latest: 최신순(기본) / ratingHigh: 별점 높은순 / ratingLow: 별점 낮은순
// (전문가 목록 정렬의 rating과는 다른 값)
export type ExpertReviewSort = 'latest' | 'ratingHigh' | 'ratingLow';

export interface ExpertReview {
  reviewId: number;
  rating: number;
  // 화면에 표시하지 않음 (Figma에 자리가 없음). 옛 데이터는 문자열이 아닌 값이 섞일 수 있음
  reviewTags: unknown[] | null;
  reviewContent: string | null;
  // UTC ISO 8601 (예: 2026-11-26T09:00:00Z)
  createdAt: string;
  // 닉네임이 없는 회원 · 탈퇴한 회원은 null (서버가 둘을 구분하지 않음)
  reviewerNickname: string | null;
  // 서버가 만든 표시용 문구 (예: 졸업사진 촬영). 없으면 null
  serviceName: string | null;
}

export interface ExpertReviewPage {
  content: ExpertReview[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ExpertReviewQuery {
  sort: ExpertReviewSort;
  // 0부터 시작
  page: number;
  // 서버 기본값 20
  size: number;
}

// 작가의 리뷰 목록. 평균 평점 · 리뷰 수 · AI 요약은 상세 정보(fetchExpertDetail)에서 받음
export async function fetchExpertReviews(expertId: number, query: ExpertReviewQuery) {
  const { data } = await client.get<ApiResponse<ExpertReviewPage>>(`/experts/${expertId}/reviews`, {
    params: query,
  });
  if (!data.result) throw new Error('리뷰 목록 응답이 비어 있습니다.');
  return data.result;
}
