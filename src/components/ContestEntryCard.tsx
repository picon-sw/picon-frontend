import { Link } from 'react-router';
import { formatVotes } from '../constants/contests';
import styles from './ContestEntryCard.module.css';

interface ContestEntryCardProps {
  // 누르면 이동할 상세 주소
  to: string;
  imageUrl: string;
  title: string;
  // ' 작가'를 뺀 닉네임
  authorName: string;
  voteCount: number;
  // 수상작이면 사진 왼쪽 위에 'N위' 표시
  rank?: number;
}

// 콘테스트 2열 목록의 출품작 카드 (사진 + 작품명 · 표 수 · 작가)
export function ContestEntryCard({
  to,
  imageUrl,
  title,
  authorName,
  voteCount,
  rank,
}: ContestEntryCardProps) {
  return (
    <Link to={to} className={styles.card}>
      <div className={styles.image}>
        <img src={imageUrl} alt="" />
        {rank !== undefined && <span className={styles.rank}>{rank}위</span>}
      </div>
      <div className={styles.info}>
        <strong className={styles.title}>{title}</strong>
        <span className={styles.votes}>{formatVotes(voteCount)}</span>
      </div>
      <span className={styles.author}>{authorName} 작가</span>
    </Link>
  );
}
