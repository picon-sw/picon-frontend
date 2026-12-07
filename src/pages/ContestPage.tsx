import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import chevronIcon from '../assets/icons/contest/chevron-right.svg';
import trophyIcon from '../assets/icons/contest/trophy.svg';
import { ContestEntryCard } from '../components/ContestEntryCard';
import { ContestHeader } from '../components/ContestHeader';
import {
  CONTEST_CATEGORY_LABEL,
  CONTEST_ENTRIES,
  CURRENT_CONTEST,
  LAST_CONTEST,
  formatVotes,
  type ContestCategory,
  type ContestEntry,
} from '../constants/contests';
import styles from './ContestPage.module.css';

type ContestSort = 'popular' | 'name' | 'latest';

const SORT_OPTIONS: { value: ContestSort; label: string }[] = [
  { value: 'popular', label: '인기순' },
  { value: 'name', label: '이름순' },
  { value: 'latest', label: '등록순' },
];

const CATEGORIES: ContestCategory[] = ['shoot', 'edit'];

// 인기순: 표 많은 순 / 이름순: 작품명 가나다순 / 등록순: 최근 등록한 순
function sortEntries(entries: ContestEntry[], sort: ContestSort) {
  return [...entries].sort((a, b) => {
    if (sort === 'name') return a.title.localeCompare(b.title, 'ko');
    if (sort === 'latest') return b.createdAt.localeCompare(a.createdAt);
    return b.voteCount - a.voteCount;
  });
}

// 콘테스트 메인 (이번 달 출품작 목록)
// TODO: 콘테스트 API 연동 시 더미 데이터(src/constants/contests.ts)를 API 응답으로 교체
export function ContestPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 상세에서 뒤로 왔을 때 보던 부문이 유지되도록 주소(?tab=edit)에 남김
  const category: ContestCategory = searchParams.get('tab') === 'edit' ? 'edit' : 'shoot';
  const [sort, setSort] = useState<ContestSort>('popular');

  const categoryEntries = CONTEST_ENTRIES.filter((entry) => entry.category === category);
  const entries = sortEntries(categoryEntries, sort);
  const totalVotes = categoryEntries.reduce((sum, entry) => sum + entry.voteCount, 0);

  return (
    <main className={styles.page}>
      <ContestHeader title="CONTEST" />

      <section className={styles.banner}>
        <img src={CURRENT_CONTEST.bannerImage} alt="" />
        <div className={styles.bannerContent}>
          <span className={styles.eyebrow}>
            {CURRENT_CONTEST.eyebrow} · D-{CURRENT_CONTEST.dDay}
          </span>
          <h2 className={styles.theme}>{CURRENT_CONTEST.theme}</h2>
          <p className={styles.bannerDescription}>{CURRENT_CONTEST.description}</p>
        </div>
      </section>

      <div className={styles.tabs} role="tablist" aria-label="콘테스트 부문">
        {CATEGORIES.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={category === value}
            className={category === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() =>
              setSearchParams(value === 'edit' ? { tab: 'edit' } : {}, { replace: true })
            }
          >
            {CONTEST_CATEGORY_LABEL[value]} 부문
          </button>
        ))}
      </div>

      <div className={styles.toolbar}>
        <div className={styles.sorts}>
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={sort === option.value}
              className={
                sort === option.value ? `${styles.sort} ${styles.sortActive}` : styles.sort
              }
              onClick={() => setSort(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className={styles.total}>총 {formatVotes(totalVotes)}</span>
      </div>

      <ul className={styles.list} aria-label={`${CONTEST_CATEGORY_LABEL[category]} 부문 출품작`}>
        {entries.map((entry) => (
          <li key={entry.entryId}>
            <ContestEntryCard
              to={`/contests/entries/${entry.entryId}`}
              imageUrl={entry.imageUrls[0]}
              title={entry.title}
              authorName={entry.authorName}
              voteCount={entry.voteCount}
            />
          </li>
        ))}
      </ul>

      <Link to="/contests/winners" className={styles.winners}>
        <span className={styles.winnersIcon}>
          <img src={trophyIcon} alt="" />
        </span>
        <span className={styles.winnersText}>
          <span className={styles.winnersLabel}>지난달 수상작 보기</span>
          <strong className={styles.winnersTitle}>
            {LAST_CONTEST.month}월, ‘{LAST_CONTEST.theme}’
          </strong>
        </span>
        <img src={chevronIcon} alt="" className={styles.winnersChevron} />
      </Link>
    </main>
  );
}
