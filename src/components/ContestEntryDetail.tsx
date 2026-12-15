import type { ReactNode } from 'react';
import { formatVotes, type ContestEntry } from '../constants/contests';
import { ContestEntryCard } from './ContestEntryCard';
import { ContestPhotoSlider } from './ContestPhotoSlider';
import { PageHeader } from './PageHeader';
import styles from './ContestEntryDetail.module.css';

// 편집 부문 사진 2장은 보정 전 → 보정 후 순서
const EDIT_SLIDE_LABELS = ['보정 전', '보정 후'];

interface ContestEntryDetailProps {
  entry: ContestEntry;
  // ← 누르면 이동할 주소
  backTo: string;
  // 사진 아래 파란 글씨 (예: 촬영 부문, 8월 촬영 부문 1위)
  label: string;
  voteCount: number;
  // 작품명 오른쪽 버튼 (투표하기 · 투표 완료 · 내 작품 등). 수상작은 없음
  action?: ReactNode;
  // 설명 아래 안내 상자 (예: 투표가 끝났어요.)
  notice?: string;
  // 아래 2열 목록 (같은 부문의 다른 작품). action은 사진 위 투표 버튼
  others: {
    entry: ContestEntry;
    to: string;
    rank?: number;
    voteCount?: number;
    action?: ReactNode;
  }[];
}

// 콘테스트 출품작 · 수상작 상세 화면 공통 (Figma "11. 콘테스트 출품작 상세")
export function ContestEntryDetail({
  entry,
  backTo,
  label,
  voteCount,
  action,
  notice,
  others,
}: ContestEntryDetailProps) {
  const slideLabels =
    entry.category === 'edit' && entry.imageUrls.length === EDIT_SLIDE_LABELS.length
      ? EDIT_SLIDE_LABELS
      : undefined;

  return (
    <main className={styles.page}>
      <PageHeader title="출품작 상세" backTo={backTo} />

      <div className={styles.photo}>
        <ContestPhotoSlider
          imageUrls={entry.imageUrls}
          label={entry.title}
          slideLabels={slideLabels}
        />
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
        {/* TODO: 상세 API 연동 시 작가 프로필 사진 */}
        <span className={styles.avatar} aria-hidden="true" />
        <span className={styles.authorName}>{entry.authorName} 작가</span>
        {/* TODO: 상세 API에 작가 ID가 오면 작가 프로필로 이동 (지금은 더미 작가라 프로필이 없음) */}
        <button type="button" className={styles.profileButton}>
          프로필 &gt;
        </button>
      </div>

      <p className={styles.description}>{entry.description}</p>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      <hr className={styles.divider} />

      {others.length > 0 && (
        <ul className={styles.others} aria-label="다른 작품">
          {others.map((other) => (
            <li key={other.entry.entryId}>
              <ContestEntryCard
                to={other.to}
                imageUrl={other.entry.imageUrls[0]}
                title={other.entry.title}
                authorName={other.entry.authorName}
                voteCount={other.voteCount ?? other.entry.voteCount}
                rank={other.rank}
                action={other.action}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
