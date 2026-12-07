import { Link } from 'react-router';
import { ContestEntryCard } from '../components/ContestEntryCard';
import { ContestHeader } from '../components/ContestHeader';
import {
  CONTEST_CATEGORY_LABEL,
  LAST_CONTEST,
  LAST_CONTEST_WINNERS,
  formatVotes,
  type ContestCategory,
} from '../constants/contests';
import styles from './ContestWinnersPage.module.css';

const CATEGORIES: ContestCategory[] = ['shoot', 'edit'];

// 지난달 수상작 보기 (부문별 1 · 2 · 3위)
// TODO: 콘테스트 API 연동 시 더미 데이터를 API 응답으로 교체
export function ContestWinnersPage() {
  return (
    <main className={styles.page}>
      <ContestHeader title={LAST_CONTEST.theme} backTo="/contests" />

      {CATEGORIES.map((category) => {
        const winners = LAST_CONTEST_WINNERS.filter((winner) => winner.category === category).sort(
          (a, b) => a.rank - b.rank,
        );
        const [first, ...rest] = winners;
        if (!first) return null;

        return (
          <section key={category} className={styles.section}>
            <h2 className={styles.sectionTitle}>{CONTEST_CATEGORY_LABEL[category]} 부문</h2>

            <Link to={`/contests/winners/${first.entryId}`} className={styles.first}>
              <div className={styles.firstImage}>
                <img src={first.imageUrls[0]} alt="" />
                <span className={styles.rank}>{first.rank}위</span>
              </div>
              <div className={styles.firstInfo}>
                <strong className={styles.firstTitle}>{first.title}</strong>
                <p className={styles.firstDescription}>{first.description}</p>
                <div className={styles.firstFooter}>
                  <span className={styles.firstAuthor}>{first.authorName} 작가</span>
                  <div className={styles.firstMeta}>
                    <span className={styles.votes}>{formatVotes(first.voteCount)}</span>
                    {first.authorBadge && <span className={styles.badge}>{first.authorBadge}</span>}
                  </div>
                </div>
              </div>
            </Link>

            {rest.length > 0 && (
              <ul className={styles.list}>
                {rest.map((winner) => (
                  <li key={winner.entryId}>
                    <ContestEntryCard
                      to={`/contests/winners/${winner.entryId}`}
                      imageUrl={winner.imageUrls[0]}
                      title={winner.title}
                      authorName={winner.authorName}
                      voteCount={winner.voteCount}
                      rank={winner.rank}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}
