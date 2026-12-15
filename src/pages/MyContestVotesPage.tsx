import { useEffect, useRef, useState } from 'react';
import {
  fetchAllMyContestVotes,
  type ContestEntryCategory,
  type MyContestVote,
} from '../api/contests';
import heartFilledIcon from '../assets/icons/my/heart-filled.svg';
import { PageHeader } from '../components/PageHeader';
import { SegmentTabs } from '../components/SegmentTabs';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { CONTEST_MONTHS, formatVotes, type ContestCategory } from '../constants/contests';
import { daysBetween, kstToday, toKstDateKey } from '../utils/kst';
import styles from './MyContestVotesPage.module.css';

const CATEGORY_TABS: { value: ContestCategory; label: string }[] = [
  { value: 'shoot', label: '촬영 부문' },
  { value: 'edit', label: '편집 부문' },
];

const CATEGORY_CODE: Record<ContestCategory, ContestEntryCategory> = {
  shoot: 'SHOOTING',
  edit: 'EDITING',
};

// 사진이 깨져서(주소 만료) 다시 불러오는 건 1분에 한 번까지
const IMAGE_RELOAD_INTERVAL = 60 * 1000;

interface ContestVoteGroup {
  contestId: number;
  // 회차 정보는 그 회차의 첫 작품 값 사용
  first: MyContestVote;
  votes: MyContestVote[];
}

// 회차별로 묶음. 최근에 투표한 회차가 위, 회차 안에서는 최근 투표순 (서버 순서 그대로)
function groupByContest(votes: MyContestVote[]): ContestVoteGroup[] {
  const groups = new Map<number, ContestVoteGroup>();
  for (const vote of votes) {
    const group = groups.get(vote.contestId);
    if (group) group.votes.push(vote);
    else groups.set(vote.contestId, { contestId: vote.contestId, first: vote, votes: [vote] });
  }
  return [...groups.values()];
}

// 'YYYY-MM-DD' → 'MM.DD'
function shortDate(key: string): string {
  const [, month, day] = key.split('-');
  return `${month}.${day}`;
}

// 진행 중이면 D-day, 시작 전 · 끝났으면 상태 (투표 가능 여부는 서버 상태 기준)
function statusLabel({ contestStatus, endDate }: MyContestVote, today: string) {
  if (contestStatus === 'UPCOMING') return { label: '시작 전', ongoing: false };
  if (contestStatus === 'CLOSED') return { label: '종료', ongoing: false };
  const days = daysBetween(today, endDate);
  return { label: days <= 0 ? 'D-DAY' : `D-${days}`, ongoing: true };
}

interface VoteImageProps {
  imageUrl: string | null;
  onError: () => void;
}

// 사진이 없거나 못 불러오면 회색 빈 칸 (주소 만료면 목록을 다시 받아 새 주소로 교체)
function VoteImage({ imageUrl, onError }: VoteImageProps) {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) return null;
  return (
    <img
      className={styles.image}
      src={imageUrl}
      alt=""
      onError={() => {
        setFailed(true);
        onError();
      }}
    />
  );
}

// 불러오는 동안: 회차 제목 + 작품 카드 2개 자리
function VotesSkeleton() {
  return (
    <SkeletonGroup label="투표 내역을 불러오는 중" className={styles.group}>
      <Skeleton width={90} height={12} />
      <Skeleton width="60%" height={18} />
      <div className={styles.grid}>
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton key={index} radius={12} className={styles.skeletonImage} />
        ))}
      </div>
    </SkeletonGroup>
  );
}

// 콘테스트 투표 내역 (나의 활동 → 콘테스트 투표 내역)
export function MyContestVotesPage() {
  const [category, setCategory] = useState<ContestCategory>('shoot');
  const [votes, setVotes] = useState<MyContestVote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  // 1 증가하면 다시 조회 (다시 시도 · 사진 주소 만료)
  const [loadCount, setLoadCount] = useState(0);
  const lastLoadedAt = useRef(0);
  const [today] = useState(kstToday);

  useEffect(() => {
    let ignore = false;
    fetchAllMyContestVotes()
      .then((result) => {
        if (ignore) return;
        lastLoadedAt.current = Date.now();
        setVotes(result);
        setLoadError(false);
      })
      .catch(() => {
        if (!ignore) setLoadError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [loadCount]);

  const retry = () => {
    setLoadError(false);
    setLoading(true);
    setLoadCount((prev) => prev + 1);
  };

  // 사진 주소가 만료됐을 수 있어 목록을 다시 받음 (보이는 목록은 그대로 두고 조용히)
  const reloadImages = () => {
    if (loading || Date.now() - lastLoadedAt.current < IMAGE_RELOAD_INTERVAL) return;
    lastLoadedAt.current = Date.now();
    setLoadCount((prev) => prev + 1);
  };

  const groups = groupByContest(votes.filter((vote) => vote.category === CATEGORY_CODE[category]));

  return (
    <main className={styles.page}>
      <PageHeader title="콘테스트 투표 내역" backTo="/my/activity" />
      <SegmentTabs
        tabs={CATEGORY_TABS}
        value={category}
        onChange={setCategory}
        label="콘테스트 부문"
      />

      {loading ? (
        <VotesSkeleton />
      ) : groups.length > 0 ? (
        groups.map(({ contestId, first, votes: groupVotes }) => {
          const status = statusLabel(first, today);
          const month = Number(first.startDate.split('-')[1]);
          return (
            <section key={contestId} className={styles.group} aria-label={first.contestTitle}>
              <p className={styles.eyebrow}>{CONTEST_MONTHS[month - 1]} CONTEST</p>
              <div className={styles.titleRow}>
                <h2 className={styles.groupTitle}>{first.contestTitle}</h2>
                <span className={status.ongoing ? styles.statusOngoing : styles.statusEnded}>
                  {status.label}
                </span>
              </div>
              <p className={styles.info}>
                {shortDate(first.startDate)} ~ {shortDate(first.endDate)}
              </p>

              <ul className={styles.grid}>
                {groupVotes.map((vote) => (
                  <li key={vote.entryId} className={styles.work}>
                    <div className={styles.imageWrap}>
                      {/* 주소가 바뀌면(재조회) 실패 표시를 처음부터 다시 */}
                      <VoteImage
                        key={vote.imageUrl ?? ''}
                        imageUrl={vote.imageUrl}
                        onError={reloadImages}
                      />
                      <span className={styles.badgeVoted}>투표 완료</span>
                    </div>
                    <p className={styles.workTitle}>{vote.title}</p>
                    <p className={styles.author}>
                      {vote.authorName ? `by ${vote.authorName}` : '알 수 없는 작가'}
                    </p>
                    <p className={styles.votes}>
                      <img src={heartFilledIcon} alt="" />
                      <strong>{formatVotes(vote.voteCount)}</strong>
                      <span>· {shortDate(toKstDateKey(vote.votedAt))} 투표</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      ) : loadError ? (
        <div className={styles.empty} role="alert">
          <p>투표 내역을 불러오지 못했어요.</p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      ) : (
        <p className={styles.empty}>투표한 작품이 없어요.</p>
      )}
    </main>
  );
}
