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

// ---- 나의 콘테스트 투표 내역 (나의 활동) ----

// 투표 · 취소 후 무효화할 react-query 키 (나의 활동 미리보기)
export const MY_CONTEST_VOTES_QUERY_KEY = ['members', 'me', 'contest-votes'] as const;

export interface MyContestVote {
  entryId: number;
  title: string;
  // Pre-signed URL (10분 유효)
  imageUrl: string | null;
  // 탈퇴 등으로 없으면 null
  authorName: string | null;
  category: ContestEntryCategory;
  // 이 작품의 전체 득표 수 (내 투표 수 아님)
  voteCount: number;
  // 내가 투표한 일시 (UTC ISO 8601). 다시 투표하면 새 일시
  votedAt: string;
  contestId: number;
  contestTitle: string;
  contestStatus: ContestStatus;
  // 'YYYY-MM-DD' (한국 날짜, 시간 없음)
  startDate: string;
  endDate: string;
}

export interface MyContestVotePage {
  content: MyContestVote[];
  page: number;
  size: number;
  // 내가 지금 투표해 둔 작품 수
  totalElements: number;
  totalPages: number;
  last: boolean;
}

// 최근 투표순 (같으면 나중 투표가 앞). 취소한 투표는 없음, 종료된 회차는 포함
export async function fetchMyContestVotePage(page: number, size: number) {
  const { data } = await client.get<ApiResponse<MyContestVotePage>>('/members/me/contest-votes', {
    params: { page, size },
  });
  if (!data.isSuccess || !data.result) throw new Error('투표 내역 응답이 올바르지 않아요');
  return data.result;
}

const ALL_VOTES_PAGE_SIZE = 100;
// 안전장치 (100 x 50 = 5,000개)
const MAX_VOTE_PAGES = 50;

// 투표 내역 전체 (100개씩 마지막 페이지까지, entryId 중복 제거)
// 서버에 부문(촬영/편집) 필터가 없어서 전부 받은 뒤 화면에서 나눔. 하나라도 실패하면 전체 실패
export async function fetchAllMyContestVotes(): Promise<MyContestVote[]> {
  const votes: MyContestVote[] = [];
  const seen = new Set<number>();
  for (let page = 0; page < MAX_VOTE_PAGES; page += 1) {
    const result = await fetchMyContestVotePage(page, ALL_VOTES_PAGE_SIZE);
    for (const vote of result.content) {
      if (seen.has(vote.entryId)) continue;
      seen.add(vote.entryId);
      votes.push(vote);
    }
    if (result.last || result.content.length < ALL_VOTES_PAGE_SIZE) break;
  }
  return votes;
}
