import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { formatVotes } from '../constants/contests';
import styles from './ContestEntryCard.module.css';

interface ContestEntryCardProps {
  // 누르면 이동할 상세 주소 (없으면 눌러도 이동하지 않음)
  to?: string;
  imageUrl: string | null;
  title: string;
  // ' 작가'를 뺀 닉네임. 없으면 '알 수 없는 작가'
  authorName: string | null;
  voteCount: number;
  // 수상작이면 사진 왼쪽 위에 'N위' 표시
  rank?: number;
  // 사진 오른쪽 아래에 올리는 버튼 (투표)
  action?: ReactNode;
  // 사진을 불러오지 못했을 때 (Pre-signed URL 만료 등)
  onImageError?: () => void;
}

// 콘테스트 2열 목록의 출품작 카드 (사진 + 작품명 · 표 수 · 작가)
export function ContestEntryCard({
  to,
  imageUrl,
  title,
  authorName,
  voteCount,
  rank,
  action,
  onImageError,
}: ContestEntryCardProps) {
  const content = (
    <>
      <div className={styles.image}>
        {imageUrl && <img src={imageUrl} alt="" onError={onImageError} />}
        {rank !== undefined && <span className={styles.rank}>{rank}위</span>}
      </div>
      <div className={styles.info}>
        <strong className={styles.title}>{title}</strong>
        <span className={styles.votes}>{formatVotes(voteCount)}</span>
      </div>
      <span className={styles.author}>{authorName ? `${authorName} 작가` : '알 수 없는 작가'}</span>
    </>
  );

  return (
    <div className={styles.wrapper}>
      {to ? (
        <Link to={to} className={styles.card}>
          {content}
        </Link>
      ) : (
        <div className={styles.card}>{content}</div>
      )}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
