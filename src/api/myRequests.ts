import { formatMonthDay, startOfToday, toDateKey, fromDateKey } from '../utils/date';
import { client, type ApiResponse } from './client';

// ---- 나의 의뢰 (의뢰 메인 목록 · 마이페이지 내 의뢰 내역) ----

export type MyRequestTab = 'ongoing' | 'completed';

// 의뢰 카드 상태 (이름은 의뢰 흐름 UX 정리 '의뢰 메인 카드 상태'와 같음)
export type MyRequestStatus =
  | 'waiting' // 제안 대기
  | 'proposal' // 제안 도착
  | 'confirmed' // 예약 확정
  | 'photosArrived' // 사진 도착
  | 'editWaiting' // 작업 대기 (편집, 시작 전)
  | 'editing' // 보정 중
  | 'revising' // 수정 중
  | 'completed' // 완료
  | 'closed' // 제안 마감(미선택)
  | 'expertCanceled' // 작가 취소
  | 'canceled' // 의뢰 취소
  | 'unknown'; // 상태 확인 중 (서버가 예약 정보로 상태를 정하지 못함. 진행 중 탭)

export const MY_REQUEST_STATUS_LABEL: Record<MyRequestStatus, string> = {
  waiting: '제안 대기',
  proposal: '제안 도착',
  confirmed: '예약 확정',
  photosArrived: '사진 도착',
  editWaiting: '작업 대기',
  editing: '보정 중',
  revising: '수정 중',
  completed: '완료',
  closed: '제안 마감(미선택)',
  expertCanceled: '작가 취소',
  canceled: '의뢰 취소',
  unknown: '상태 확인 중',
};

export interface RequestPhotographer {
  id: number;
  name: string;
  // 백엔드에서 받은 이미지 URL. 없으면 빈 동그라미로 표시
  profileImageUrl?: string;
}

interface BaseMyRequest {
  id: number;
  status: MyRequestStatus;
  title: string;
  // 카드 오른쪽 위 안내 (촬영 D-21, 촬영일 11월 3일 (화) 등)
  scheduleLabel: string;
  // 예약 후에는 담당 작가 1명, 그 전에는 비어 있음
  photographers: RequestPhotographer[];
  // 받은 제안 수
  proposalCount: number;
  // 카드 아래 안내. 작가가 없을 때는 headline이 굵은 첫 줄
  headline?: string;
  message: string;
}

// 촬영: 날짜(시간) · 지역 · 인원 / 편집: 요청일
export type MyRequest = BaseMyRequest &
  (
    | { kind: 'shoot'; date: string; time?: string; place: string; people: number | null }
    | { kind: 'edit'; requestedDate: string }
  );

export function formatMyRequestMeta(request: MyRequest): string {
  if (request.kind === 'edit') return `${request.requestedDate} 요청`;
  const date = request.time ? `${request.date} ${request.time}` : request.date;
  return [date, request.place, request.people ? `${request.people}명` : '']
    .filter(Boolean)
    .join(' · ');
}

// 의뢰 카드를 눌렀을 때 갈 상세 화면 (의뢰 메인 · 마이페이지 내 의뢰 내역 공통)
// TODO: 의뢰 상세·제안 목록 API가 나오면 상태별 상세 화면 연결
// 지금 상세 화면은 임시 데이터라 실제 의뢰 id로 열면 다른 의뢰가 보여서 연결하지 않음
// 상태 확인 중(unknown)은 상세 · 취소 · 수정 등을 열지 않음 (백엔드 권장)
export function getMyRequestDetailPath(request: MyRequest): string | null {
  void request;
  return null;
}

// ---- API 응답 → 카드 ----

type DisplayStatus =
  | 'WAITING_FOR_PROPOSAL'
  | 'PROPOSAL_RECEIVED'
  | 'RESERVATION_CONFIRMED'
  | 'RESERVATION_IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'UNKNOWN';

interface MyRequestItem {
  requestId: number;
  title: string;
  serviceType: 'SHOOTING' | 'EDITING';
  displayStatus: DisplayStatus;
  proposalCount: number;
  // 'YYYY-MM-DD' (편집이면 null)
  preferredDate: string | null;
  // 'HH:mm' 또는 'HH:mm:ss' (편집이면 null)
  preferredTime: string | null;
  // 예: 서울특별시 마포구 (편집이면 null)
  region: string | null;
  locationDetail: string | null;
  peopleCount: number | null;
  reservation: {
    reservationId: number;
    reservationStatus: string;
    expertId: number;
    expertNickname: string;
    reservationDate: string | null;
    reservationTime: string | null;
  } | null;
  // UTC 시각 (예: 2026-12-05T10:00:00Z)
  createdAt: string;
}

interface MyRequestPage {
  content: MyRequestItem[];
  totalElements: number;
  inProgressCount: number;
  completedCount: number;
}

// 서버 최대 페이지 크기
const PAGE_SIZE = 100;
// 전체 조회 안전장치: 이 페이지 수(5,000건)를 넘으면 멈춤
const MAX_PAGES = 50;
// 의뢰 메인 목록의 무한 스크롤 한 번에 받는 개수
const SCROLL_PAGE_SIZE = 10;

const toHourMinute = (time: string | null) => time?.slice(0, 5);

// 오늘부터 남은 날 (오늘이면 0)
function daysUntil(dateKey: string): number {
  const diff = fromDateKey(dateKey).getTime() - startOfToday().getTime();
  return Math.round(diff / (24 * 60 * 60 * 1000));
}

// 예: 서울특별시 마포구 + 경의선책거리 → 마포구 경의선책거리
function formatPlace(region: string | null, detail: string | null): string {
  const area = region?.split(' ').at(-1) ?? '';
  return [area, detail].filter(Boolean).join(' ');
}

function toStatus({ displayStatus, serviceType }: MyRequestItem): MyRequestStatus | null {
  const edit = serviceType === 'EDITING';
  switch (displayStatus) {
    case 'WAITING_FOR_PROPOSAL':
      return 'waiting';
    case 'PROPOSAL_RECEIVED':
      return 'proposal';
    case 'RESERVATION_CONFIRMED':
      return edit ? 'editWaiting' : 'confirmed';
    case 'RESERVATION_IN_PROGRESS':
      return edit ? 'editing' : 'confirmed';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'canceled';
    case 'UNKNOWN':
      return 'unknown';
    default:
      // 서버도 판단하지 못한 상태는 보여 주지 않음
      return null;
  }
}

const MESSAGES: Record<MyRequestStatus, { shoot: string; edit: string }> = {
  waiting: {
    shoot: '작가의 촬영 계획과 견적을 기다리고 있어요.',
    edit: '24시간 안에 샘플과 견적이 도착해요.',
  },
  proposal: { shoot: '', edit: '' },
  confirmed: { shoot: '일정이 확정되었어요.', edit: '' },
  photosArrived: { shoot: '', edit: '' },
  editWaiting: { shoot: '', edit: '작가가 곧 작업을 시작해요.' },
  editing: { shoot: '', edit: '보정 작업을 하고 있어요.' },
  revising: { shoot: '', edit: '' },
  completed: { shoot: '의뢰가 완료됐어요.', edit: '보정이 완료됐어요.' },
  closed: { shoot: '', edit: '' },
  expertCanceled: { shoot: '', edit: '' },
  canceled: { shoot: '의뢰를 취소했어요.', edit: '의뢰를 취소했어요.' },
  unknown: { shoot: '의뢰 상태를 확인하고 있어요.', edit: '의뢰 상태를 확인하고 있어요.' },
};

function toCard(item: MyRequestItem): MyRequest | null {
  const status = toStatus(item);
  if (!status) return null;
  const kindKey = item.serviceType === 'EDITING' ? 'edit' : 'shoot';
  const { reservation } = item;
  const photographers = reservation
    ? [{ id: reservation.expertId, name: reservation.expertNickname }]
    : [];

  // 촬영일: 예약 확정 날짜가 있으면 그 날짜, 없으면 희망 날짜
  const shootDate = reservation?.reservationDate ?? item.preferredDate;
  let scheduleLabel = '';
  if (kindKey === 'shoot' && shootDate) {
    const days = daysUntil(shootDate);
    scheduleLabel =
      status === 'confirmed' && days >= 0
        ? `촬영 D-${days}`
        : status === 'completed'
          ? `촬영일 ${formatMonthDay(shootDate)}`
          : '';
  }

  const base = {
    id: item.requestId,
    status,
    title: item.title,
    scheduleLabel,
    photographers,
    proposalCount: item.proposalCount,
    headline:
      status === 'canceled'
        ? '의뢰 취소'
        : status === 'waiting'
          ? '제안 대기 중'
          : status === 'unknown'
            ? '상태 확인 중'
            : undefined,
    message:
      status === 'proposal'
        ? `새로운 제안 ${item.proposalCount}개가 도착했어요.`
        : MESSAGES[status][kindKey],
  };

  if (kindKey === 'edit') {
    return {
      ...base,
      kind: 'edit',
      requestedDate: formatMonthDay(toDateKey(new Date(item.createdAt))),
    };
  }
  return {
    ...base,
    kind: 'shoot',
    date: shootDate ? formatMonthDay(shootDate) : '',
    time: toHourMinute(reservation?.reservationTime ?? item.preferredTime),
    place: formatPlace(item.region, item.locationDetail),
    people: item.peopleCount,
  };
}

const TAB_STATUS: Record<MyRequestTab, 'IN_PROGRESS' | 'COMPLETED'> = {
  ongoing: 'IN_PROGRESS',
  completed: 'COMPLETED',
};

// 최신 등록순 (등록 시각이 같으면 의뢰 ID 큰 순)
async function fetchPage(tab: MyRequestTab, page: number, size: number): Promise<MyRequestPage> {
  const { data } = await client.get<ApiResponse<MyRequestPage>>('/members/me/requests', {
    params: { status: TAB_STATUS[tab], page, size },
  });
  if (!data.isSuccess || !data.result) throw new Error('나의 의뢰 응답이 올바르지 않아요');
  return data.result;
}

const toCards = (items: MyRequestItem[]) => items.flatMap((item) => toCard(item) ?? []);

// 첫 100개 (나의 활동 미리보기용)
async function fetchTab(tab: MyRequestTab): Promise<MyRequest[]> {
  return toCards((await fetchPage(tab, 0, PAGE_SIZE)).content);
}

// 탭의 의뢰를 마지막 페이지까지 100개씩 이어서 받음 (requestId 중복 제거)
// 중간에 하나라도 실패하면 전체 실패 (일부만 보여 주면 개수가 틀려짐)
async function fetchAllOfTab(tab: MyRequestTab): Promise<MyRequestItem[]> {
  const items: MyRequestItem[] = [];
  const seen = new Set<number>();
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchPage(tab, page, PAGE_SIZE);
    for (const item of result.content) {
      if (seen.has(item.requestId)) continue;
      seen.add(item.requestId);
      items.push(item);
    }
    // 덜 찬 페이지거나 전체 개수만큼 받았으면 끝
    const done =
      result.content.length < PAGE_SIZE || (page + 1) * PAGE_SIZE >= result.totalElements;
    if (done) break;
  }
  return items;
}

export interface MyRequestScrollPage {
  requests: MyRequest[];
  // 마지막 페이지면 더 요청하지 않음
  last: boolean;
  // 진행 중 · 완료 탭 전체 개수 (촬영·편집 합산, 어느 탭을 조회해도 둘 다 옴)
  counts: Record<MyRequestTab, number>;
}

// 의뢰 메인 목록: 탭별로 10개씩 (page는 0부터)
export async function fetchMyRequestPage(
  tab: MyRequestTab,
  page: number,
): Promise<MyRequestScrollPage> {
  const result = await fetchPage(tab, page, SCROLL_PAGE_SIZE);
  return {
    requests: toCards(result.content),
    last:
      result.content.length < SCROLL_PAGE_SIZE ||
      (page + 1) * SCROLL_PAGE_SIZE >= result.totalElements,
    counts: { ongoing: result.inProgressCount, completed: result.completedCount },
  };
}

// 마이페이지 내 의뢰 내역: 진행 중 / 완료 전체 (최근 의뢰가 앞)
// 서버에 촬영/편집 필터와 종류별 개수가 없어서 전부 받은 뒤 화면에서 종류별로 나누고 셈
export async function fetchAllMyRequests(): Promise<Record<MyRequestTab, MyRequest[]>> {
  const [ongoing, completed] = await Promise.all([
    fetchAllOfTab('ongoing'),
    fetchAllOfTab('completed'),
  ]);
  // 두 탭을 받는 사이에 완료된 의뢰는 양쪽에 올 수 있어 완료 쪽만 남김
  const completedIds = new Set(completed.map(({ requestId }) => requestId));
  return {
    ongoing: toCards(ongoing.filter(({ requestId }) => !completedIds.has(requestId))),
    completed: toCards(completed),
  };
}

// 진행 중 / 완료 목록 첫 100개씩 (나의 활동 미리보기)
export async function fetchMyRequests(): Promise<Record<MyRequestTab, MyRequest[]>> {
  const [ongoing, completed] = await Promise.all([fetchTab('ongoing'), fetchTab('completed')]);
  return { ongoing, completed };
}
