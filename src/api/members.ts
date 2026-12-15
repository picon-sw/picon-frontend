import { isAxiosError } from 'axios';
import { client, type ApiResponse } from './client';

// 필요한 도움. 촬영과 편집을 모두 고르면 SHOOTING_EDITING
export type ServiceType = 'SHOOTING' | 'SHOOTING_EDITING' | 'EDITING';

// 앱 전체 표기에 맞춰 EDITING은 '편집' (백엔드 문서의 '보정'과 같은 뜻)
export const SERVICE_TYPE_LABEL: Record<ServiceType, string> = {
  SHOOTING: '촬영',
  EDITING: '편집',
  SHOOTING_EDITING: '촬영 및 편집',
};

export type Mood =
  'BRIGHT' | 'NATURAL' | 'CALM' | 'SOPHISTICATED' | 'DREAMY' | 'DISTINCTIVE' | 'DRAMATIC';

// 사진 분위기 코드와 화면 표시 (API 명세 '분위기 코드' 표와 같은 순서)
export const MOODS: { code: Mood; label: string }[] = [
  { code: 'BRIGHT', label: '밝음' },
  { code: 'NATURAL', label: '자연스러움' },
  { code: 'CALM', label: '차분함' },
  { code: 'SOPHISTICATED', label: '세련됨' },
  { code: 'DREAMY', label: '몽환적' },
  { code: 'DISTINCTIVE', label: '개성적' },
  { code: 'DRAMATIC', label: '극적 표현' },
];

// 서버 검증 규칙과 같게 맞춤
export const MAX_MOODS = 3;
export const NICKNAME_MAX_LENGTH = 20;

export type Gender = 'MALE' | 'FEMALE';

export interface OnboardingRequest {
  termsAgreed: boolean;
  privacyAgreed: boolean;
  // 동의하지 않아도 false로 꼭 보냄
  marketingAgreed: boolean;
  serviceType: ServiceType;
  // 1~3개, 중복 없이
  moods: Mood[];
  nickname: string;
  // 선택 항목은 입력하지 않으면 null
  birth: string | null; // yyyy-MM-dd, 오늘 이전
  gender: Gender | null;
  phoneNumber: string | null; // 하이픈 없이 숫자 10~11자리
  // 업로드에 성공한 프로필 사진 imageKey. 사진이 없으면 필드를 빼고 보냄 (빈 문자열 금지)
  profileImageKey?: string;
}

// 약관 동의부터 프로필까지 한 번에 저장. 이미 온보딩한 회원이면 409
// 프로필 사진 imageKey가 서버에 없으면 404 IMAGE_NOT_FOUND
export async function completeOnboarding(body: OnboardingRequest) {
  await client.put<ApiResponse<undefined>>('/members/me/onboarding', body);
}

// ---- 마이페이지 메인 ----

export interface MyPageSummary {
  // 미등록이면 null
  nickname: string | null;
  // Pre-signed URL (10분 유효). 저장해 두지 말고 화면에 바로 사용. 없으면 null
  profileImage: string | null;
  introduction: string | null;
  // 관심 분야 (온보딩에서 저장). 없으면 null
  serviceType: ServiceType | null;
  // 선호 취향 (온보딩에서 저장). 없으면 빈 배열
  moods: Mood[];
  // 내 전체 의뢰 수 (진행 중 · 완료 · 취소 포함)
  requestCount: number;
  // 의뢰인으로서 작성한 리뷰 수
  reviewCount: number;
  // 찜 목록 tabCounts.all과 같은 값
  favoriteCount: number;
}

// 마이페이지 메인 (프로필 · 취향 · 활동 개수를 한 번에)
export async function fetchMyPageSummary() {
  const { data } = await client.get<ApiResponse<MyPageSummary>>('/members/me');
  if (!data.result) throw new Error('마이페이지 응답이 비어 있습니다.');
  return data.result;
}

// ---- 관심 분야 · 사진 취향 수정 (마이페이지 → 내 취향 설정) ----

export interface UpdatePreferencesRequest {
  serviceType: ServiceType;
  // 1~3개, 중복 없이 (바꾸지 않은 값도 함께 보내는 전체 교체)
  moods: Mood[];
}

// 성공 응답에는 result가 없음. 저장 후 마이페이지(GET /members/me)를 다시 받아 반영
export async function updatePreferences(body: UpdatePreferencesRequest) {
  await client.put<ApiResponse<undefined>>('/members/me/preferences', body);
}

// invalid: 잘못된 값(400) / notOnboarded: 온보딩 전(409)
export type PreferencesError = 'invalid' | 'notOnboarded' | 'unauthorized' | 'other';

export function getPreferencesError(error: unknown): PreferencesError {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 401) return 'unauthorized';
  if (status === 400) return 'invalid';
  if (status === 409) return 'notOnboarded';
  return 'other';
}
