import { useState } from 'react';
import { useParams } from 'react-router';
import { ContestEntryDetail } from '../components/ContestEntryDetail';
import { ContestHeader } from '../components/ContestHeader';
import {
  CONTEST_CATEGORY_LABEL,
  CONTEST_ENTRIES,
  findContestEntry,
  type ContestEntry,
} from '../constants/contests';
import styles from './ContestEntryDetailPage.module.css';

interface EntryDetailProps {
  entry: ContestEntry;
}

// 투표는 더미라 이 화면 안에서만 바뀜 (다른 화면 · 새로고침하면 처음 상태)
// TODO: 콘테스트 API 연동 시 투표 요청 · 내 투표 여부를 서버 값으로
function EntryDetail({ entry }: EntryDetailProps) {
  const [voted, setVoted] = useState(false);
  const others = CONTEST_ENTRIES.filter(
    (other) => other.category === entry.category && other.entryId !== entry.entryId,
  );
  const backTo = entry.category === 'edit' ? '/contests?tab=edit' : '/contests';

  return (
    <ContestEntryDetail
      entry={entry}
      backTo={backTo}
      label={`${CONTEST_CATEGORY_LABEL[entry.category]} 부문`}
      voteCount={entry.voteCount + (voted ? 1 : 0)}
      action={
        <button
          type="button"
          className={styles.voteButton}
          disabled={voted}
          onClick={() => setVoted(true)}
        >
          {voted ? '투표 완료' : '투표하기'}
        </button>
      }
      others={others.map((other) => ({
        entry: other,
        to: `/contests/entries/${other.entryId}`,
      }))}
    />
  );
}

// 콘테스트 출품작 상세 (Figma "콘테스트 상세화면")
export function ContestEntryDetailPage() {
  const { entryId } = useParams();
  const entry = findContestEntry(entryId);

  if (!entry) {
    return (
      <main className={styles.page}>
        <ContestHeader title="ENTRY DETAIL" backTo="/contests" />
        <p className={styles.status}>작품을 찾을 수 없어요.</p>
      </main>
    );
  }

  // 다른 작품으로 이동하면 투표 상태를 처음부터
  return <EntryDetail key={entry.entryId} entry={entry} />;
}
