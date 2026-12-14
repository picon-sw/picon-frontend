import { isAxiosError } from 'axios';
import type { Budget, ShootKind } from '../constants/requestOptions';
import { formatMonthDay } from '../utils/date';
import { client, type ApiResponse } from './client';
import { MOODS, type Mood } from './members';
import type { ShootLocation } from './places';

// ---- AI 채우기 (참고 사진을 보고 요청서 일부를 채워 줌) ----
export type DraftServiceType = 'SHOOTING' | 'EDITING';

export interface RequestDraft {
  valid: boolean;
  categoryGroupId: number | null;
  categoryTypeId: number | null;
  categoryId: number | null;
  moods: Mood[];
  requestText: string;
}

export async function fetchRequestDraft(
  serviceType: DraftServiceType,
  imageKey: string,
  signal: AbortSignal,
): Promise<RequestDraft> {
  const { data } = await client.post<ApiResponse<RequestDraft>>(
    '/requests/drafts',
    { serviceType, imageKey },
    { signal },
  );
  if (!data.isSuccess || !data.result) throw new Error('요청사항 초안 응답이 올바르지 않아요');
  return data.result;
}

export function getRequestDraftError(error: unknown) {
  const response = isAxiosError<ApiResponse<never>>(error) ? error.response : undefined;
  switch (response?.status) {
    case 403:
      if (response.data?.code === 'ONBOARDING_REQUIRED')
        return { onboardingRequired: true } as const;
      break;
    case 404:
      return {
        message: '참고 사진의 업로드 상태를 확인하고, 필요한 경우 사진을 다시 올려 주세요.',
      };
    case 429:
      return {
        message: '하루 20회 분석 한도를 모두 사용했어요. 한국 시간 기준 내일 다시 이용해 주세요.',
      };
    case 502:
      return { message: 'AI가 사진을 분석하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
  return { message: '요청사항을 채우지 못했어요. 다시 시도해 주세요.' };
}

// ---- 요청서 값 → 서버 코드 ----

export type BudgetRange = 'UNDER_50K' | 'FROM_50K_TO_100K' | 'OVER_100K';
export type EditIntensity = 'LOW' | 'MEDIUM' | 'HIGH';
export type EditItem = 'SKIN' | 'COLOR' | 'FACE_TYPE' | 'BODY_TYPE' | 'BACKGROUND' | 'RESTORE';

export const BUDGET_CODES: Record<Budget, BudgetRange> = {
  '5만 원 이하': 'UNDER_50K',
  '5~10만 원': 'FROM_50K_TO_100K',
  '10만 원 이상': 'OVER_100K',
};

// 보정 강도 · 보정 항목 (화면 표시 순서)
export const EDIT_INTENSITIES: { code: EditIntensity; label: string }[] = [
  { code: 'LOW', label: '자연스럽게' },
  { code: 'MEDIUM', label: '보통' },
  { code: 'HIGH', label: '확실하게' },
];
export const EDIT_ITEMS: { code: EditItem; label: string }[] = [
  { code: 'SKIN', label: '피부·잡티' },
  { code: 'COLOR', label: '색감' },
  { code: 'FACE_TYPE', label: '얼굴형' },
  { code: 'BODY_TYPE', label: '체형' },
  { code: 'BACKGROUND', label: '배경 정리·합성' },
  { code: 'RESTORE', label: '복원' },
];

// ---- 전문가 추천 (작성 중인 요청서 조건으로 조회, 저장하지 않음) ----

export type RecommendationQuery =
  | { serviceType: 'SHOOTING'; photoStyleId: number; regionCode: number }
  | { serviceType: 'EDITING'; editItems: EditItem[] };

export interface RecommendedExpert {
  expertId: number;
  nickname: string;
  // 없으면 null. URL은 최대 10분 뒤 만료되므로 저장하지 않음
  profileImage: string | null;
  rating: number;
  reviewCount: number;
  // 요청 유형(촬영/보정)의 최소 가격
  basePrice: number;
  // 요청 유형과 같은 포트폴리오 사진 최신 최대 3장
  portfolioImages: string[];
}

// 최대 20명, 맞는 작가가 없으면 빈 배열
export async function fetchExpertRecommendations(
  query: RecommendationQuery,
  signal?: AbortSignal,
): Promise<RecommendedExpert[]> {
  const params =
    query.serviceType === 'SHOOTING'
      ? query
      : { serviceType: query.serviceType, editItems: query.editItems.join(',') };
  const { data } = await client.get<ApiResponse<RecommendedExpert[]>>(
    '/requests/expert-recommendations',
    { params, signal },
  );
  if (!data.isSuccess || !data.result) throw new Error('전문가 추천 응답이 올바르지 않아요');
  return data.result;
}

// ---- 요청서 등록 (고른 작가 1~5명에게 한 번에 보냄) ----

export interface RequestCreateBase {
  title: string;
  requirement?: string;
  referenceImageKey?: string;
  expertIds: number[];
}

export type RequestCreateBody = RequestCreateBase &
  (
    | {
        serviceType: 'SHOOTING';
        photoStyleId: number;
        regionCode: number;
        locationDetail: string;
        // 'YYYY-MM-DD'
        preferredDate: string;
        // 'HH:mm'
        preferredTime: string;
        peopleCount: number;
        budgetRange: BudgetRange;
        moods: Mood[];
      }
    | {
        serviceType: 'EDITING';
        editIntensity: EditIntensity;
        editItems: EditItem[];
        toEditImageKeys: string[];
      }
  );

// 저장된 요청서 ID
export async function createRequest(body: RequestCreateBody): Promise<number> {
  const { data } = await client.post<ApiResponse<{ requestId: number }>>('/requests', body);
  if (!data.isSuccess || !data.result) throw new Error('요청서 등록 응답이 올바르지 않아요');
  return data.result.requestId;
}

// 촬영 요청서 값 → 요청서 등록 본문
export function shootRequestBody(
  form: ShootRequestForm,
  base: RequestCreateBase,
  photoStyleId: number,
  regionCode: number,
): RequestCreateBody {
  return {
    ...base,
    serviceType: 'SHOOTING',
    photoStyleId,
    regionCode,
    locationDetail: form.location.detail,
    preferredDate: form.date,
    preferredTime: form.time,
    peopleCount: form.people,
    budgetRange: BUDGET_CODES[form.budget],
    moods: form.moods
      .map((label) => MOODS.find((mood) => mood.label === label)?.code)
      .filter((code): code is Mood => code !== undefined),
  };
}

// 편집 요청서 값 → 요청서 등록 본문
export function editRequestBody(form: EditRequestForm, base: RequestCreateBase): RequestCreateBody {
  return {
    ...base,
    serviceType: 'EDITING',
    editIntensity: form.intensity,
    editItems: form.items,
    toEditImageKeys: form.imageKeys,
  };
}

// 전문가 추천 · 요청서 등록 실패 안내
export function getRequestSendError(error: unknown) {
  const response = isAxiosError<ApiResponse<never>>(error) ? error.response : undefined;
  const code = response?.data?.code;
  if (code === 'ONBOARDING_REQUIRED') return { onboardingRequired: true } as const;
  if (code === 'IMAGE_NOT_FOUND') {
    return { message: '사진이 아직 올라가지 않았어요. 요청서에서 사진을 다시 올려 주세요.' };
  }
  if (code === 'EXPERT_NOT_FOUND') {
    return { message: '지금은 요청할 수 없는 작가가 있어요. 작가를 다시 골라 주세요.' };
  }
  if (response?.status === 400) {
    return { message: '요청서 내용을 확인해 주세요. 지난 날짜거나 이미 쓴 사진일 수 있어요.' };
  }
  return { message: '요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.' };
}

// ---- 의뢰 화면 사이에 넘기는 값 (react-router location.state) ----
// 주소로 바로 들어오면 state가 없으므로, 받는 화면은 read*State가 null이면 임시 데이터를 보여 줌

// 전문가 선택 · 요청 완료 화면 위쪽 요청서 카드
export interface RequestSummary {
  title: string;
  // 촬영: 날짜 · 장소 · 인원 / 편집: 보정 항목 · 강도 · 장수
  detail: string;
}

// 예: 10월 20일 (화) 14:00
export function formatShootSchedule(date: string, time: string): string {
  return `${formatMonthDay(date)} ${time}`;
}

// 촬영 요청서에 적은 값 (전문가 선택 조건, 견적서 요약에 사용)
export interface ShootRequestForm {
  // 'YYYY-MM-DD'
  date: string;
  // 'HH:mm'
  time: string;
  location: ShootLocation;
  people: number;
  budget: Budget;
  kind: ShootKind;
  moods: string[];
  note: string;
}

// 촬영 요청서 화면에 다시 돌아왔을 때 채울 값 (history state에 저장)
// 날짜·시간은 비워서 넘길 수 있음 (촬영일이 가까워 다시 고르게 할 때)
export interface ShootFormDraft extends Omit<ShootRequestForm, 'date' | 'time'> {
  date: string | null;
  time: string | null;
  // 참고 사진 파일은 history state에 넣으면 브라우저가 버릴 수 있어서 메모리에 두고 key만 저장
  photoKey?: string;
  referenceImageKey?: string;
  // 날짜·시간 칸 아래 안내 (예: 촬영일이 가까워 날짜와 시간을 다시 골라 주세요)
  notice?: string;
  // 같은 조건으로 다시 요청할 때 이미 요청한 작가 (전문가 선택에서 뺌)
  excludeIds?: number[];
}

// 앱을 새로고침하기 전까지만 유지 (새로고침하면 사진은 다시 올려야 함)
const draftPhotos = new Map<string, File[]>();

export function saveDraftPhotos(files: File[]): string {
  const key = crypto.randomUUID();
  draftPhotos.set(key, files);
  return key;
}

export function loadDraftPhotos(key: string | undefined): File[] {
  return key ? (draftPhotos.get(key) ?? []) : [];
}

export function readShootFormDraft(state: unknown): ShootFormDraft | null {
  if (!isRecord(state) || !isRecord(state.draft)) return null;
  const draft = state.draft;
  return isRecord(draft.location) ? (draft as unknown as ShootFormDraft) : null;
}

// 편집 요청서 화면에 다시 돌아왔을 때 채울 값 (history state에 저장)
// 사진 파일은 메모리(saveDraftPhotos)에 두고 key만 저장. 새로고침하면 사진은 다시 올려야 함
export interface EditFormDraft {
  intensity: EditIntensity | null;
  items: EditItem[];
  note: string;
  // 보정할 사진 파일 묶음 key와 업로드가 끝난 파일 key (같은 순서)
  photoKey?: string;
  imageKeys: string[];
  // 참고 사진 파일 묶음 key와 업로드가 끝난 파일 key
  moodPhotoKey?: string;
  referenceImageKey?: string;
}

export function readEditFormDraft(state: unknown): EditFormDraft | null {
  if (!isRecord(state) || !isRecord(state.editDraft)) return null;
  const draft = state.editDraft;
  return Array.isArray(draft.items) && Array.isArray(draft.imageKeys)
    ? (draft as unknown as EditFormDraft)
    : null;
}

// 편집 요청서에 적은 값 (전문가 추천 조건, 요청서 등록에 사용)
export interface EditRequestForm {
  intensity: EditIntensity;
  items: EditItem[];
  // 업로드가 끝난 보정할 사진 key
  imageKeys: string[];
  note: string;
}

// 요청서 → 전문가 선택
// 요청서는 전문가 선택 화면에서 작가를 고르고 보낼 때 저장 (요청서 등록 API가 작가 ID를 함께 받음)
export interface RequestExpertsState {
  summary: RequestSummary;
  // 요청서 종류 (없으면 form이 있으면 촬영, 없으면 편집으로 봄)
  kind?: 'shoot' | 'edit';
  // 촬영 요청서 값 (편집 요청서는 없음)
  form?: ShootRequestForm;
  // 편집 요청서 값 (촬영 요청서는 없음)
  editForm?: EditRequestForm;
  // 참고 사진 key (선택)
  referenceImageKey?: string;
  // 같은 조건으로 다시 요청할 때 이미 요청한 작가 (목록에서 뺌)
  excludeIds?: number[];
  // 작가 프로필을 보고 돌아왔을 때 고른 전문가를 유지하려고 담아 둠
  selectedIds?: number[];
}

export interface SentExpert {
  id: number;
  name: string;
  profileImageUrl?: string;
}

// 전문가 선택 → 요청 완료
export interface RequestDoneState {
  summary: RequestSummary;
  experts: SentExpert[];
  // 편집이면 '보정 샘플과 견적' 안내 (없으면 촬영)
  kind?: 'shoot' | 'edit';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readNumbers(value: unknown): number[] | undefined {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === 'number')
    : undefined;
}

function isSummary(value: unknown): value is RequestSummary {
  return isRecord(value) && typeof value.title === 'string' && typeof value.detail === 'string';
}

export function readExpertsState(state: unknown): RequestExpertsState | null {
  if (!isRecord(state) || !isSummary(state.summary)) return null;
  const selectedIds = readNumbers(state.selectedIds);
  const excludeIds = readNumbers(state.excludeIds);
  const kind = state.kind === 'shoot' || state.kind === 'edit' ? state.kind : undefined;
  // form은 이 앱의 요청서 화면이 넘긴 값이라 모양만 간단히 확인
  const form =
    isRecord(state.form) && typeof state.form.date === 'string'
      ? (state.form as unknown as ShootRequestForm)
      : undefined;
  const editForm =
    isRecord(state.editForm) && Array.isArray(state.editForm.imageKeys)
      ? (state.editForm as unknown as EditRequestForm)
      : undefined;
  const referenceImageKey =
    typeof state.referenceImageKey === 'string' ? state.referenceImageKey : undefined;
  return {
    summary: state.summary,
    kind,
    form,
    editForm,
    referenceImageKey,
    excludeIds,
    selectedIds,
  };
}

export function readDoneState(state: unknown): RequestDoneState | null {
  if (!isRecord(state) || !isSummary(state.summary) || !Array.isArray(state.experts)) return null;
  const experts = state.experts.filter(
    (expert): expert is SentExpert =>
      isRecord(expert) && typeof expert.id === 'number' && typeof expert.name === 'string',
  );
  return { summary: state.summary, experts, kind: state.kind === 'edit' ? 'edit' : 'shoot' };
}

// TODO: API 나오면 이 함수 안만 client.post(`/requests/${requestId}/send`, { expertIds }) 등으로 교체
// 지금은 임시 응답 (0.5초 뒤 항상 성공)
export async function sendRequest(expertIds: number[]): Promise<void> {
  void expertIds;
  await new Promise((resolve) => setTimeout(resolve, 500));
}
