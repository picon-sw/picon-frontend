import { Link } from 'react-router';
import backIcon from '../assets/icons/explore/back.svg';
import styles from './ContestHeader.module.css';

interface ContestHeaderProps {
  // 회색 큰 제목 (예: CONTEST, ENTRY DETAIL)
  title: string;
  // 있으면 제목 왼쪽에 ← 표시, 누르면 이 주소로 이동
  backTo?: string;
}

// 콘테스트 화면 공통 상단 제목
export function ContestHeader({ title, backTo }: ContestHeaderProps) {
  return (
    <header className={styles.header}>
      {backTo && (
        <Link to={backTo} className={styles.back} aria-label="뒤로 가기">
          <img src={backIcon} alt="" />
        </Link>
      )}
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
