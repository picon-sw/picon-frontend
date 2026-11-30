import { client, type ApiResponse } from './client';

// 전문 분야. 탐색 화면은 촬영·편집 탭에 따라 항상 둘 중 하나를 보냄
// (생략하면 서버가 둘을 섞어서 줌)
export type ExploreSpecialty = 'SHOOTING' | 'EDITING';

export interface PortfolioImage {
  imageId: number;
  expertId: number;
  // "서하"처럼 닉네임만 옴
  expertNickname: string;
  // S3 Pre-signed URL (10분 유효). 저장해 두지 말고 화면에 바로 사용
  imageUrl: string;
  specialty: ExploreSpecialty;
  // TODO: 백엔드에서 작가 프로필 사진(expertProfileImageUrl) 추가 예정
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
}

// 탐색 메인 포트폴리오 이미지 목록 (최신 등록순)
// TODO: tag 필터는 백엔드 미구현이라 보내지 않음 (보내면 400). 기획 확정 후 추가
export async function fetchPortfolioImages(query: PortfolioImageQuery) {
  const { data } = await client.get<ApiResponse<PortfolioImagePage>>('/portfolio-images', {
    params: query,
  });
  if (!data.result) throw new Error('포트폴리오 이미지 목록 응답이 비어 있습니다.');
  return data.result;
}
