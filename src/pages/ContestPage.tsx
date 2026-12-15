import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  cancelContestVote,
  fetchContestEntries,
  fetchCurrentContest,
  getContestVoteError,
  voteContestEntry,
  type Contest,
  type ContestEntry,
  type ContestEntryCategory,
  type ContestEntrySort,
} from '../api/contests';
import { ContestEntryCard } from '../components/ContestEntryCard';
import { ContestHeader } from '../components/ContestHeader';
import { Spinner } from '../components/Spinner';
import { CONTEST_CATEGORY_LABEL, formatVotes, type ContestCategory } from '../constants/contests';
import styles from './ContestPage.module.css';

const SORT_OPTIONS: { value: ContestEntrySort; label: string }[] = [
  { value: 'POPULAR', label: '인기순' },
  { value: 'NAME', label: '이름순' },
  { value: 'RECENT', label: '등록순' },
];

const CATEGORIES: ContestCategory[] = ['shoot', 'edit'];
const CATEGORY_CODE: Record<ContestCategory, ContestEntryCategory> = {
  shoot: 'SHOOTING',
  edit: 'EDITING',
};

// 한 번에 받는 출품작 수 / 다시 불러올 때 한 요청에 받는 최대 (서버 최대 100)
const PAGE_SIZE = 10;
const MAX_RELOAD_SIZE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;
// 한국 시간 (UTC+9, 서머타임 없음)
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 기기 시간대와 상관없이 한국 시간 기준 오늘 ('YYYY-MM-DD')
function kstToday(): string {
  return new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// 다음 한국 시간 자정까지 남은 시간 (자정 직후에 실행되도록 1초 여유)
function msUntilKstMidnight(): number {
  return DAY_MS - ((Date.now() + KST_OFFSET_MS) % DAY_MS) + 1000;
}

// 'YYYY-MM-DD' 두 날짜 사이 일수
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}
// 사진이 깨져서(주소 만료) 다시 불러오는 건 1분에 한 번까지
const IMAGE_RELOAD_INTERVAL = 60 * 1000;

const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

// 예: DECEMBER CONTEST · D-2 / D-DAY / 투표 종료 / 1월 1일 시작 (today: 한국 시간 오늘)
// 투표는 endDate 당일까지 (다음 날 00:00 KST 마감). 날짜는 화면 표시용이고 투표 버튼은 status로 판단
function formatContestPeriod({ startDate, endDate, status }: Contest, today: string): string {
  const [, startMonth, startDay] = startDate.split('-').map(Number);
  let period: string;
  if (status === 'UPCOMING') {
    period = `${startMonth}월 ${startDay}일 시작`;
  } else {
    const days = daysBetween(today, endDate);
    period = status === 'CLOSED' || days < 0 ? '투표 종료' : days === 0 ? 'D-DAY' : `D-${days}`;
  }
  return `${MONTHS[startMonth - 1]} CONTEST · ${period}`;
}

type ListStatus = 'loading' | 'done' | 'error';

interface EntryListState {
  entries: ContestEntry[];
  // 다음에 받을 페이지 (10개 기준)
  nextPage: number;
  last: boolean;
  status: ListStatus;
}

const INITIAL_LIST: EntryListState = { entries: [], nextPage: 0, last: false, status: 'loading' };

interface EntryListProps {
  contest: Contest;
  category: ContestCategory;
  sort: ContestEntrySort;
  // 목록 응답의 전체 표 수
  onTotalVotes: (total: number) => void;
  // 투표 성공 시 전체 표 수 +1 / 취소 시 -1
  onVoted: (diff: number) => void;
  // 투표 제한(403)일 때 회차를 다시 받아 아직 투표 중인지 (true: 투표 중, false: 마감, null: 확인 실패)
  onRecheckContest: (contestId: number) => Promise<boolean | null>;
  onToast: (message: string) => void;
}

// 한 부문 · 한 정렬의 출품작 목록. 10개씩 받고 목록 끝이 보이면 다음 페이지
function EntryList({
  contest,
  category,
  sort,
  onTotalVotes,
  onVoted,
  onRecheckContest,
  onToast,
}: EntryListProps) {
  const [list, setList] = useState<EntryListState>(INITIAL_LIST);
  // 투표 · 취소 요청 중인 작품 (연속으로 누르지 못하게)
  const [votingIds, setVotingIds] = useState<number[]>([]);
  const moreTriggerRef = useRef<HTMLDivElement>(null);
  // 늦게 온 응답 무시용 (요청마다 · 화면에서 빠질 때 1씩 증가)
  const requestSeq = useRef(0);
  // 부문 · 정렬을 바꿔 이 목록이 화면에서 빠지면 false (진행 중이던 투표 결과를 반영하지 않음)
  const active = useRef(false);
  const lastImageReload = useRef(0);
  const { contestId } = contest;
  const canVote = contest.status === 'OPEN';

  // page부터 size개씩 count페이지를 받음. reload면 지금 목록을 바꾸고, 아니면 뒤에 붙임
  // 불러오는 중 표시는 부르는 쪽에서 (처음에는 이미 loading)
  const load = useCallback(
    (page: number, size: number, reload: boolean, count = 1) => {
      const seq = ++requestSeq.current;
      const query = { category: CATEGORY_CODE[category], sort, size };
      Promise.all(
        Array.from({ length: count }, (_, index) =>
          fetchContestEntries(contestId, { ...query, page: page + index }),
        ),
      )
        .then((results) => {
          // 더 최근 요청이 있거나 다른 부문 · 정렬로 바뀌었으면 무시
          if (seq !== requestSeq.current) return;
          const lastResult = results[results.length - 1];
          setList((prev) => {
            // 다른 회원의 투표로 순서가 바뀌면 앞 페이지 작품이 다시 올 수 있어 entryId로 중복 제거
            const base = reload ? [] : prev.entries;
            const ids = new Set(base.map(({ entryId }) => entryId));
            const added = results
              .flatMap(({ content }) => content)
              .filter(({ entryId }) => !ids.has(entryId) && ids.add(entryId));
            return {
              entries: [...base, ...added],
              nextPage: ((page + count) * size) / PAGE_SIZE,
              last: lastResult.last,
              status: 'done',
            };
          });
          onTotalVotes(lastResult.totalVoteCount);
        })
        .catch(() => {
          // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
          if (seq === requestSeq.current) setList((prev) => ({ ...prev, status: 'error' }));
        });
    },
    [contestId, category, sort, onTotalVotes],
  );

  const startLoad = useCallback(
    (page: number, size: number, reload: boolean) => {
      setList((prev) => ({ ...prev, status: 'loading' }));
      load(page, size, reload);
    },
    [load],
  );

  // 지금까지 받은 만큼을 처음부터 다시 받음 (스크롤 위치 유지)
  // 100개 이하면 한 번에, 넘으면 100개씩 나눠서 모두 받음
  const reloadLoaded = useCallback(
    (loadedCount: number) => {
      const count = Math.max(loadedCount, 1);
      setList((prev) => ({ ...prev, status: 'loading' }));
      if (count <= MAX_RELOAD_SIZE) {
        load(0, Math.ceil(count / PAGE_SIZE) * PAGE_SIZE, true);
      } else {
        load(0, MAX_RELOAD_SIZE, true, Math.ceil(count / MAX_RELOAD_SIZE));
      }
    },
    [load],
  );

  // 화면에서 빠지면 진행 중이던 요청의 응답을 무시
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      requestSeq.current += 1;
    };
  }, []);

  useEffect(() => {
    load(0, PAGE_SIZE, true);
  }, [load]);

  // 목록 끝이 화면에 보이면 다음 페이지 요청
  useEffect(() => {
    const trigger = moreTriggerRef.current;
    if (!trigger || list.status !== 'done' || list.last) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) startLoad(list.nextPage, PAGE_SIZE, false);
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [list.status, list.last, list.nextPage, startLoad]);

  const retry = () => {
    if (list.entries.length === 0) startLoad(0, PAGE_SIZE, true);
    else startLoad(list.nextPage, PAGE_SIZE, false);
  };

  // 사진 주소(10분 유효)가 만료돼 깨지면 목록을 다시 받아 새 주소로
  const reloadImages = () => {
    const now = Date.now();
    if (list.status === 'loading' || now - lastImageReload.current < IMAGE_RELOAD_INTERVAL) return;
    lastImageReload.current = now;
    reloadLoaded(list.entries.length);
  };

  // 성공하면 누른 작품과 전체 표 수를 바로 바꿈 (응답에 바뀐 값이 없음)
  // 인기순이면 순서도 바뀌므로 서버 목록을 다시 받음 (스크롤 위치 유지)
  const toggleVote = async (entry: ContestEntry) => {
    const { entryId, voted } = entry;
    if (!canVote || votingIds.includes(entryId)) return;
    setVotingIds((prev) => [...prev, entryId]);
    try {
      if (voted) await cancelContestVote(entryId);
      else await voteContestEntry(entryId);
      if (!active.current) return;
      const diff = voted ? -1 : 1;
      setList((prev) => ({
        ...prev,
        entries: prev.entries.map((item) =>
          item.entryId === entryId
            ? { ...item, voted: !voted, voteCount: Math.max(item.voteCount + diff, 0) }
            : item,
        ),
      }));
      onVoted(diff);
      if (sort === 'POPULAR') reloadLoaded(list.entries.length);
    } catch (error) {
      if (!active.current) return;
      const reason = getContestVoteError(error);
      if (reason === 'unauthorized') return;
      if (reason === 'notAllowed') {
        // 내 작품 · 투표 기간이 아님 둘 다 같은 코드라 회차 상태로 구분
        const open = await onRecheckContest(contestId);
        if (!active.current) return;
        onToast(
          open === true
            ? '내 작품에는 투표할 수 없어요.'
            : open === false
              ? '투표가 마감됐어요.'
              : '지금은 투표할 수 없어요.',
        );
      } else if (reason === 'notFound') {
        onToast('작품을 찾을 수 없어요.');
      } else if (reason === 'other') {
        onToast(
          voted
            ? '투표를 취소하지 못했어요. 다시 시도해 주세요.'
            : '투표하지 못했어요. 다시 시도해 주세요.',
        );
      }
      // 이미 투표했거나 없는 작품이면 목록이 오래된 것이라 다시 받음
      if (reason === 'alreadyVoted' || reason === 'notFound') reloadLoaded(list.entries.length);
    } finally {
      if (active.current) setVotingIds((prev) => prev.filter((id) => id !== entryId));
    }
  };

  const { entries, status, last } = list;

  return (
    <>
      {entries.length > 0 && (
        <ul className={styles.list} aria-label={`${CONTEST_CATEGORY_LABEL[category]} 부문 출품작`}>
          {entries.map((entry) => (
            <li key={entry.entryId}>
              <ContestEntryCard
                imageUrl={entry.imageUrl}
                title={entry.title}
                authorName={entry.authorName}
                voteCount={entry.voteCount}
                onImageError={reloadImages}
                // 투표는 OPEN일 때만. 내 작품은 누를 수 없는 '내 작품' 표시
                action={
                  !canVote ? undefined : entry.isMine ? (
                    <span className={styles.mineLabel}>내 작품</span>
                  ) : (
                    <button
                      type="button"
                      className={
                        entry.voted ? `${styles.voteButton} ${styles.voted}` : styles.voteButton
                      }
                      aria-pressed={entry.voted}
                      aria-label={`${entry.title} ${entry.voted ? '투표 취소' : '투표하기'}`}
                      disabled={votingIds.includes(entry.entryId)}
                      onClick={() => void toggleVote(entry)}
                    >
                      <span aria-hidden="true">{entry.voted ? '♥' : '♡'}</span>
                      {entry.voted ? '완료' : '투표'}
                    </button>
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}

      {/* 처음 불러올 때는 가운데, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && (
        <div className={styles.loading}>
          <Spinner
            size={24}
            label={entries.length > 0 ? '다음 목록을 불러오는 중' : '출품작을 불러오는 중'}
          />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.status} role="alert">
          <p>
            {entries.length > 0 ? '다음 목록을 불러오지 못했어요.' : '출품작을 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && entries.length === 0 && (
        <p className={styles.status}>아직 출품작이 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </>
  );
}

// 콘테스트 메인 (이번 회차 출품작 목록)
// 출품작 상세 · 지난달 수상작은 API가 생기면 연결
export function ContestPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 뒤로 왔을 때 보던 부문이 유지되도록 주소(?tab=edit)에 남김
  const category: ContestCategory = searchParams.get('tab') === 'edit' ? 'edit' : 'shoot';
  const [sort, setSort] = useState<ContestEntrySort>('POPULAR');
  // undefined: 불러오는 중 / null: 콘테스트 없음
  const [contest, setContest] = useState<Contest | null | undefined>(undefined);
  const [contestError, setContestError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [bannerBroken, setBannerBroken] = useState(false);
  // 콘테스트 전체 표 수 (첫 목록 응답 전에는 null)
  const [totalVotes, setTotalVotes] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // 한국 시간 오늘 (D-day 표시용). 자정이 지나면 바뀌고 회차를 다시 받음
  const [today, setToday] = useState(kstToday);

  useEffect(() => {
    let ignore = false;
    fetchCurrentContest()
      .then((result) => {
        if (ignore) return;
        setContest(result);
        setBannerBroken(false);
      })
      .catch(() => {
        if (!ignore) setContestError(true);
      });
    return () => {
      ignore = true;
    };
  }, [retryCount]);

  // 화면을 켜 둔 채로 한국 시간 자정이 지나거나, 날짜가 바뀐 뒤 앱으로 돌아오면
  // D-day를 다시 계산하고 회차를 다시 받음 (서버가 날짜에 따라 상태를 바꿈)
  useEffect(() => {
    const refreshIfNewDay = () => {
      const next = kstToday();
      if (next === today) return;
      setToday(next);
      setRetryCount((prev) => prev + 1);
    };
    const timer = setTimeout(refreshIfNewDay, msUntilKstMidnight());
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshIfNewDay();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [today]);

  // 투표 제한(403)일 때 회차를 다시 받아 상태 확인. 마감이면 배너 · 버튼도 바로 바뀜
  const recheckContest = useCallback(async (contestId: number) => {
    try {
      const result = await fetchCurrentContest();
      setContest(result);
      return result?.contestId === contestId && result.status === 'OPEN';
    } catch {
      return null;
    }
  }, []);

  // 토스트는 2초 뒤 사라짐
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  const addTotalVotes = useCallback((diff: number) => {
    setTotalVotes((prev) => (prev === null ? prev : Math.max(prev + diff, 0)));
  }, []);

  const retryContest = () => {
    setContestError(false);
    setRetryCount((prev) => prev + 1);
  };

  if (contestError || contest === undefined || contest === null) {
    return (
      <main className={styles.page}>
        <ContestHeader title="CONTEST" />
        {contestError ? (
          <div className={styles.status} role="alert">
            <p>콘테스트를 불러오지 못했어요.</p>
            <button type="button" className={styles.retryButton} onClick={retryContest}>
              다시 시도
            </button>
          </div>
        ) : contest === null ? (
          <p className={styles.status}>지금은 진행 중인 콘테스트가 없어요.</p>
        ) : (
          <div className={styles.loading}>
            <Spinner size={24} label="콘테스트를 불러오는 중" />
          </div>
        )}
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <ContestHeader title="CONTEST" />

      <section
        className={
          contest.thumbnailUrl && !bannerBroken
            ? styles.banner
            : `${styles.banner} ${styles.bannerEmpty}`
        }
      >
        {contest.thumbnailUrl && !bannerBroken && (
          <img src={contest.thumbnailUrl} alt="" onError={() => setBannerBroken(true)} />
        )}
        <div className={styles.bannerContent}>
          <span className={styles.eyebrow}>{formatContestPeriod(contest, today)}</span>
          <h2 className={styles.theme}>{contest.title}</h2>
          <p className={styles.bannerDescription}>{contest.description}</p>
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
        {totalVotes !== null && (
          <span className={styles.total}>전체 {formatVotes(totalVotes)}</span>
        )}
      </div>

      {/* 부문 · 정렬을 바꾸면 처음부터 */}
      <EntryList
        key={`${contest.contestId}-${category}-${sort}`}
        contest={contest}
        category={category}
        sort={sort}
        onTotalVotes={setTotalVotes}
        onVoted={addTotalVotes}
        onRecheckContest={recheckContest}
        onToast={setToast}
      />

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}
    </main>
  );
}
