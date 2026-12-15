import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { ContestEntryDetail } from '../components/ContestEntryDetail';
import { PageHeader } from '../components/PageHeader';
import {
  CONTEST_CATEGORY_LABEL,
  CONTEST_ENTRIES,
  CURRENT_CONTEST,
  findContestEntry,
  type ContestEntry,
} from '../constants/contests';
import { formatMonthDay } from '../utils/date';
import styles from './ContestEntryDetailPage.module.css';

interface HeartIconProps {
  filled: boolean;
  size: number;
}

// 투표 버튼 하트 (♡ 투표 전 / ♥ 투표 완료). 색은 버튼 글씨색을 따름
function HeartIcon({ filled, size }: HeartIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 투표 종료 · 투표 예정 안내 (OPEN이면 없음)
function getNotice(): string | undefined {
  if (CURRENT_CONTEST.status === 'CLOSED') return '투표가 끝났어요.';
  if (CURRENT_CONTEST.status === 'UPCOMING') {
    // '9월 1일 (월)' → '9월 1일'
    const startDay = formatMonthDay(CURRENT_CONTEST.startDate).replace(/ \(.\)$/, '');
    return `${startDay}부터 투표할 수 있어요.`;
  }
  return undefined;
}

interface EntryDetailProps {
  entry: ContestEntry;
}

// 투표는 더미라 이 화면 안에서만 바뀜 (다른 화면 · 새로고침하면 처음 상태)
// TODO: 상세 API 연동 시 투표 요청(POST · DELETE /api/contest-entries/{entryId}/vote) · voted · isMine을 서버 값으로
function EntryDetail({ entry }: EntryDetailProps) {
  // 이 화면에서 투표한 작품 (지금 작품 + 아래 다른 작품)
  const [votedIds, setVotedIds] = useState<number[]>([]);
  const canVote = CURRENT_CONTEST.status === 'OPEN';
  const others = CONTEST_ENTRIES.filter(
    (other) => other.category === entry.category && other.entryId !== entry.entryId,
  );
  const backTo = entry.category === 'edit' ? '/contests?tab=edit' : '/contests';

  const isVoted = (entryId: number) => votedIds.includes(entryId);
  const countVotes = (item: ContestEntry) => item.voteCount + (isVoted(item.entryId) ? 1 : 0);
  // 투표 기간(OPEN)에는 다시 누르면 취소
  const toggleVote = (entryId: number) => {
    if (!canVote) return;
    setVotedIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId],
    );
  };

  const voted = isVoted(entry.entryId);
  let action: ReactNode;
  if (entry.isMine) {
    action = <span className={`${styles.voteButton} ${styles.mine}`}>내 작품</span>;
  } else if (!canVote) {
    action = (
      <button type="button" className={`${styles.voteButton} ${styles.disabled}`} disabled>
        {CURRENT_CONTEST.status === 'CLOSED' ? '투표 종료' : '투표 예정'}
      </button>
    );
  } else {
    action = (
      <button
        type="button"
        className={voted ? `${styles.voteButton} ${styles.voted}` : styles.voteButton}
        aria-pressed={voted}
        aria-label={voted ? '투표 취소' : '투표하기'}
        onClick={() => toggleVote(entry.entryId)}
      >
        <HeartIcon filled={voted} size={14} />
        {voted ? '투표 완료' : '투표하기'}
      </button>
    );
  }

  return (
    <ContestEntryDetail
      entry={entry}
      backTo={backTo}
      label={`${CONTEST_CATEGORY_LABEL[entry.category]} 부문`}
      voteCount={countVotes(entry)}
      action={action}
      notice={getNotice()}
      others={others.map((other) => {
        const otherVoted = isVoted(other.entryId);
        return {
          entry: other,
          to: `/contests/entries/${other.entryId}`,
          voteCount: countVotes(other),
          // 투표는 OPEN일 때만, 내 작품은 버튼 없음
          action:
            canVote && !other.isMine ? (
              <button
                type="button"
                className={otherVoted ? `${styles.cardVote} ${styles.cardVoted}` : styles.cardVote}
                aria-pressed={otherVoted}
                aria-label={`${other.title} ${otherVoted ? '투표 취소' : '투표하기'}`}
                onClick={() => toggleVote(other.entryId)}
              >
                <HeartIcon filled={otherVoted} size={16} />
              </button>
            ) : undefined,
        };
      })}
    />
  );
}

// 콘테스트 출품작 상세 (Figma "11. 콘테스트 출품작 상세")
// 상세 조회 API가 없어 더미 데이터. 목록(실제 API)에서는 아직 이 화면으로 이동하지 않음
export function ContestEntryDetailPage() {
  const { entryId } = useParams();
  const entry = findContestEntry(entryId);

  if (!entry) {
    return (
      <main className={styles.page}>
        <PageHeader title="출품작 상세" backTo="/contests" />
        <p className={styles.status}>작품을 찾을 수 없어요.</p>
      </main>
    );
  }

  // 다른 작품으로 이동하면 투표 상태를 처음부터
  return <EntryDetail key={entry.entryId} entry={entry} />;
}
