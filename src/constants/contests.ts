// 콘테스트 화면 더미 데이터
// TODO: 콘테스트 API 연동 시 이 파일을 API 응답으로 교체
import type { ContestStatus } from '../api/contests';
import {
  DEMO_CONTEST_BANNER_IMAGE,
  DEMO_CONTEST_ENTRY_IMAGES,
  DEMO_CONTEST_WINNER_IMAGES,
} from './demoImages';

export type ContestCategory = 'shoot' | 'edit';

export const CONTEST_CATEGORY_LABEL: Record<ContestCategory, string> = {
  shoot: '촬영',
  edit: '편집',
};

// 회차 이름 앞 영문 월 (예: DECEMBER CONTEST)
export const CONTEST_MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

export interface ContestEntry {
  entryId: number;
  category: ContestCategory;
  title: string;
  // ' 작가'를 뺀 닉네임
  authorName: string;
  description: string;
  // 촬영 부문은 1장, 편집 부문은 2장
  imageUrls: string[];
  voteCount: number;
  // 등록순 정렬용
  createdAt: string;
  // 로그인 회원 본인의 작품인지 (투표 버튼 대신 '내 작품')
  isMine?: boolean;
}

export interface ContestWinner extends ContestEntry {
  rank: number;
  // 작가 이름 아래 작은 글씨 (예: 신규 전문가)
  authorBadge?: string;
}

const entryImage = (index: number) =>
  DEMO_CONTEST_ENTRY_IMAGES[index % DEMO_CONTEST_ENTRY_IMAGES.length];
const winnerImage = (index: number) =>
  DEMO_CONTEST_WINNER_IMAGES[index % DEMO_CONTEST_WINNER_IMAGES.length];

// 이번 달 콘테스트 (메인 배너)
export const CURRENT_CONTEST = {
  eyebrow: 'SEPTEMBER CONTEST',
  dDay: 8,
  theme: '가을의 미학',
  description: '짙어지는 계절의 빛과 색을 담아주세요.',
  bannerImage: DEMO_CONTEST_BANNER_IMAGE,
  // 출품작 상세 투표 버튼 상태용 (OPEN일 때만 투표 · 취소)
  status: 'OPEN' as ContestStatus,
  // 'YYYY-MM-DD'. UPCOMING일 때 'M월 D일부터 투표할 수 있어요.' 안내
  startDate: '2026-09-01',
};

// 지난달 콘테스트 (수상작 화면)
export const LAST_CONTEST = {
  month: 8,
  theme: '초록의 숲',
};

const SHOOT_DESCRIPTION =
  '처마의 곡선과 단풍 가지가 서로 겹치지 않도록 몸을 낮추고 각도를 여러 번 바꿔 가며 촬영했습니다. 연못에 비친 정자와 단풍이 위아래로 이어지는 순간을 포착했고, 색은 자연스럽게 보이도록 붉은색의 채도를 조금 낮췄습니다. 시간이 천천히 흐르는 듯한 고궁의 분위기가 전해지길 바랐습니다.';
const EDIT_DESCRIPTION =
  '먼저 노출과 대비를 조정해 사진의 기본 밝기를 잡았습니다. 하이라이트는 낮추고 그림자는 살짝 들어 올려서, 필름 특유의 부드럽고 완만한 대비를 만들었습니다. 이어서 색을 입혔습니다. 그림자 영역에는 청록색을, 밝은 영역에는 따뜻한 주황색을 더해 서로 다른 색이 공존하는 필름 느낌을 냈습니다.';
const WINNER_DESCRIPTION =
  '길이 안쪽으로 굽어 들어가는 모습이 보이도록 낮은 자세에서 길을 따라 시선이 이어지는 구도를 잡았습니다. 앞쪽에는 이끼의 질감이 선명하게 보이게 하고, 뒤쪽은 아침 안개에 살짝 묻히도록 해서 깊이감을 만들었습니다. 나뭇잎 사이로 들어오는 아침 빛이 이끼 위에 부드럽게 닿는 순간까지 기다렸다가 셔터를 눌렀습니다.';

// 이번 달 출품작
export const CONTEST_ENTRIES: ContestEntry[] = [
  {
    entryId: 1,
    category: 'shoot',
    title: '엇갈린 시선',
    authorName: '미르',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(0)],
    voteCount: 2310,
    createdAt: '2026-09-03',
  },
  {
    entryId: 2,
    category: 'shoot',
    title: '가을이 우리를 스칠 때',
    authorName: '니콜',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(1)],
    voteCount: 1985,
    createdAt: '2026-09-05',
  },
  {
    entryId: 3,
    category: 'shoot',
    title: '가을의 뒷모습',
    authorName: '지오',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(2)],
    voteCount: 1640,
    createdAt: '2026-09-02',
  },
  {
    entryId: 4,
    category: 'shoot',
    title: '저무는 계절의 온도',
    authorName: '이지',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(3)],
    voteCount: 1420,
    createdAt: '2026-09-08',
  },
  {
    entryId: 5,
    category: 'shoot',
    title: '낙엽이 쌓인 오후',
    authorName: '하율',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(4)],
    voteCount: 1120,
    createdAt: '2026-09-10',
  },
  {
    entryId: 6,
    category: 'shoot',
    title: '단풍 아래 벤치',
    authorName: '서윤',
    description: SHOOT_DESCRIPTION,
    imageUrls: [entryImage(5)],
    voteCount: 945,
    createdAt: '2026-09-12',
    isMine: true,
  },
  {
    entryId: 7,
    category: 'edit',
    title: '흐린 날의 필름',
    authorName: '미르',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(0), entryImage(4)],
    voteCount: 2150,
    createdAt: '2026-09-04',
  },
  {
    entryId: 8,
    category: 'edit',
    title: '골목에 번진 네온',
    authorName: '니콜',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(1), entryImage(5)],
    voteCount: 1870,
    createdAt: '2026-09-06',
  },
  {
    entryId: 9,
    category: 'edit',
    title: '빛이 머무는 오후',
    authorName: '지오',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(2), entryImage(6)],
    voteCount: 1530,
    createdAt: '2026-09-01',
  },
  {
    entryId: 10,
    category: 'edit',
    title: '밤산책',
    authorName: '이지',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(3), entryImage(7)],
    voteCount: 1260,
    createdAt: '2026-09-09',
  },
  {
    entryId: 11,
    category: 'edit',
    title: '오래된 사진첩',
    authorName: '하율',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(6), entryImage(0)],
    voteCount: 980,
    createdAt: '2026-09-11',
  },
  {
    entryId: 12,
    category: 'edit',
    title: '노을빛 창가',
    authorName: '서윤',
    description: EDIT_DESCRIPTION,
    imageUrls: [entryImage(7), entryImage(1)],
    voteCount: 760,
    createdAt: '2026-09-13',
  },
];

// 지난달 수상작 (부문별 1 · 2 · 3위)
export const LAST_CONTEST_WINNERS: ContestWinner[] = [
  {
    entryId: 101,
    category: 'shoot',
    rank: 1,
    title: '이끼 낀 길의 아침',
    authorName: '니콜',
    authorBadge: '신규 전문가',
    description: WINNER_DESCRIPTION,
    imageUrls: [winnerImage(0)],
    voteCount: 1945,
    createdAt: '2026-08-04',
  },
  {
    entryId: 102,
    category: 'shoot',
    rank: 2,
    title: '퇴근길의 초록',
    authorName: '지오',
    description: SHOOT_DESCRIPTION,
    imageUrls: [winnerImage(1)],
    voteCount: 945,
    createdAt: '2026-08-06',
  },
  {
    entryId: 103,
    category: 'shoot',
    rank: 3,
    title: '깊은 초록의 기억',
    authorName: '이지',
    description: SHOOT_DESCRIPTION,
    imageUrls: [winnerImage(2)],
    voteCount: 878,
    createdAt: '2026-08-02',
  },
  {
    entryId: 104,
    category: 'edit',
    rank: 1,
    title: '영화 속 한 장면, 여름',
    authorName: '니콜',
    authorBadge: '신규 전문가',
    description: WINNER_DESCRIPTION,
    imageUrls: [winnerImage(3), winnerImage(4)],
    voteCount: 1145,
    createdAt: '2026-08-05',
  },
  {
    entryId: 105,
    category: 'edit',
    rank: 2,
    title: '초록',
    authorName: '지오',
    description: EDIT_DESCRIPTION,
    imageUrls: [winnerImage(5), winnerImage(0)],
    voteCount: 945,
    createdAt: '2026-08-07',
  },
  {
    entryId: 106,
    category: 'edit',
    rank: 3,
    title: '나무의 색깔',
    authorName: '이지',
    description: EDIT_DESCRIPTION,
    imageUrls: [winnerImage(6), winnerImage(1)],
    voteCount: 878,
    createdAt: '2026-08-03',
  },
];

export function findContestEntry(entryId: string | undefined) {
  return CONTEST_ENTRIES.find((entry) => String(entry.entryId) === entryId);
}

export function findContestWinner(entryId: string | undefined) {
  return LAST_CONTEST_WINNERS.find((winner) => String(winner.entryId) === entryId);
}

// 1945 → '1,945표'
export function formatVotes(count: number) {
  return `${count.toLocaleString('ko-KR')}표`;
}
