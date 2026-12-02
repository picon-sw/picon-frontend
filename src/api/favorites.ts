import { client, type ApiResponse } from './client';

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
