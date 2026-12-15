import { isAxiosError } from 'axios';
import { client, type ApiResponse } from './client';

// ---- 콘테스트 (콘테스트 메인) ----

// UPCOMING: 시작 전 / OPEN: 투표 중 / CLOSED: 종료. 투표 가능 여부는 날짜가 아니라 이 값으로 판단
export type ContestStatus = 'UPCOMING' | 'OPEN' | 'CLOSED';

export interface Contest {
  contestId: number;
  title: string;
  description: string;
  // 'YYYY-MM-DD' (한국 시간). 투표는 startDate 00:00 ~ endDate 다음 날 00:00
  startDate: string;
  endDate: string;
  // Pre-signed URL (10분 유효). 없으면 null
  thumbnailUrl: string | null;
  status: ContestStatus;
}

// 지금 보여 줄 콘테스트 (OPEN 우선, 없으면 시작일이 가장 늦은 회차). 회차가 없으면 null
export async function fetchCurrentContest(): Promise<Contest | null> {
  const { data } = await client.get<ApiResponse<Contest>>('/contests/current');
  if (!data.isSuccess) throw new Error('콘테스트 응답이 올바르지 않아요');
  return data.result ?? null;
}

export type ContestEntryCategory = 'SHOOTING' | 'EDITING';
// 인기순(표 많은 순) · 이름순(작품명) · 등록순(최근). 같으면 entryId 큰 순
export type ContestEntrySort = 'POPULAR' | 'NAME' | 'RECENT';

export interface ContestEntry {
  entryId: number;
  title: string;
  // Pre-signed URL (10분 유효)
  imageUrl: string | null;
  // 탈퇴 등으로 없으면 null
  authorName: string | null;
  voteCount: number;
  // 로그인 회원이 투표했는지
  voted: boolean;
  // 로그인 회원 본인의 작품인지 (voted와 별개. 닉네임 비교로 판단하지 않음)
  isMine: boolean;
}

export interface ContestEntryPage {
  content: ContestEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
  // 콘테스트 전체 표 수 (부문 · 페이지와 관계없음)
  totalVoteCount: number;
}

export interface ContestEntryQuery {
  category: ContestEntryCategory;
  sort: ContestEntrySort;
  // 0부터
  page: number;
  // 1~100
  size: number;
}

export async function fetchContestEntries(
  contestId: number,
  query: ContestEntryQuery,
): Promise<ContestEntryPage> {
  const { data } = await client.get<ApiResponse<ContestEntryPage>>(
    `/contests/${contestId}/entries`,
    { params: query },
  );
  if (!data.isSuccess || !data.result) throw new Error('출품작 목록 응답이 올바르지 않아요');
  return data.result;
}

// 투표 · 투표 취소 (응답에 바뀐 값은 없음). OPEN일 때만 가능
export async function voteContestEntry(entryId: number): Promise<void> {
  await client.post(`/contest-entries/${entryId}/vote`);
}

export async function cancelContestVote(entryId: number): Promise<void> {
  await client.delete(`/contest-entries/${entryId}/vote`);
}

// notAllowed: 내 작품 / alreadyVoted: 이미 투표함 (목록이 오래됨) / notFound: 없는 작품
export type ContestVoteError =
  'notAllowed' | 'alreadyVoted' | 'notFound' | 'unauthorized' | 'other';

export function getContestVoteError(error: unknown): ContestVoteError {
  const response = isAxiosError<ApiResponse<never>>(error) ? error.response : undefined;
  const code = response?.data?.code;
  if (response?.status === 401) return 'unauthorized';
  if (code === 'VOTE_NOT_ALLOWED') return 'notAllowed';
  if (code === 'ALREADY_VOTED') return 'alreadyVoted';
  if (code === 'ENTRY_NOT_FOUND') return 'notFound';
  return 'other';
}
