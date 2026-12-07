import { useParams } from 'react-router';
import { ContestEntryDetail } from '../components/ContestEntryDetail';
import { ContestHeader } from '../components/ContestHeader';
import {
  CONTEST_CATEGORY_LABEL,
  LAST_CONTEST,
  LAST_CONTEST_WINNERS,
  findContestWinner,
} from '../constants/contests';
import styles from './ContestEntryDetailPage.module.css';

// 지난달 수상작 상세 (Figma "지난달 수상작 보기 상세 화면"). 투표 버튼 없음
export function ContestWinnerDetailPage() {
  const { entryId } = useParams();
  const winner = findContestWinner(entryId);

  if (!winner) {
    return (
      <main className={styles.page}>
        <ContestHeader title="ENTRY DETAIL" backTo="/contests/winners" />
        <p className={styles.status}>작품을 찾을 수 없어요.</p>
      </main>
    );
  }

  const others = LAST_CONTEST_WINNERS.filter(
    (other) => other.category === winner.category && other.entryId !== winner.entryId,
  );

  return (
    <ContestEntryDetail
      entry={winner}
      backTo="/contests/winners"
      label={`${LAST_CONTEST.month}월 ${CONTEST_CATEGORY_LABEL[winner.category]} 부문 ${winner.rank}위`}
      voteCount={winner.voteCount}
      others={others.map((other) => ({
        entry: other,
        to: `/contests/winners/${other.entryId}`,
        rank: other.rank,
      }))}
    />
  );
}
