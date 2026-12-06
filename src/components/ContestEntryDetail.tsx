import type { ReactNode } from 'react';
import { formatVotes, type ContestEntry } from '../constants/contests';
import { ContestEntryCard } from './ContestEntryCard';
import { ContestHeader } from './ContestHeader';
import { ContestPhotoSlider } from './ContestPhotoSlider';
import styles from './ContestEntryDetail.module.css';

interface ContestEntryDetailProps {
  entry: ContestEntry;
  // ← 누르면 이동할 주소
  backTo: string;
  // 사진 아래 파란 글씨 (예: 촬영 부문, 8월 촬영 부문 1위)
  label: string;
  voteCount: number;
  // 작품명 오른쪽 버튼 (투표하기). 수상작은 없음
  action?: ReactNode;
  // 아래 2열 목록 (같은 부문의 다른 작품)
  others: { entry: ContestEntry; to: string; rank?: number }[];
}

// 콘테스트 출품작 · 수상작 상세 화면 공통 (Figma "ENTRY DETAIL")
export function ContestEntryDetail({
  entry,
  backTo,
  label,
  voteCount,
  action,
  others,
}: ContestEntryDetailProps) {
  return (
    <main className={styles.page}>
      <ContestHeader title="ENTRY DETAIL" backTo={backTo} />

      <div className={styles.photo}>
        <ContestPhotoSlider imageUrls={entry.imageUrls} label={entry.title} />
      </div>

      <div className={styles.meta}>
        <span className={styles.label}>{label}</span>
        <span className={styles.votes}>{formatVotes(voteCount)}</span>
      </div>

      <div className={styles.titleRow}>
        <h2 className={styles.title}>{entry.title}</h2>
        {action}
      </div>

      <div className={styles.author}>
        <span className={styles.avatar} aria-hidden="true" />
        <span className={styles.authorName}>{entry.authorName} 작가</span>
        {/* TODO: 콘테스트 API 연동 시 작가 프로필로 이동 (지금은 더미 작가라 프로필이 없음) */}
        <button type="button" className={styles.profileButton}>
          프로필
        </button>
      </div>

      <p className={styles.description}>{entry.description}</p>

      {others.length > 0 && (
        <ul className={styles.others} aria-label="다른 작품">
          {others.map((other) => (
            <li key={other.entry.entryId}>
              <ContestEntryCard
                to={other.to}
                imageUrl={other.entry.imageUrls[0]}
                title={other.entry.title}
                authorName={other.entry.authorName}
                voteCount={other.entry.voteCount}
                rank={other.rank}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
