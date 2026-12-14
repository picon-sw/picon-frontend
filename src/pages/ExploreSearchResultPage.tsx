import axios from 'axios';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  fetchExperts,
  SPECIALTY_LABEL,
  type ExploreSpecialty,
  type ExpertSearchQuery,
  type ExpertSort,
  type ExpertSummary,
} from '../api/explore';
import { shortenRegionName } from '../api/places';
import backIcon from '../assets/icons/request/arrow-left.svg';
import chevronDownIcon from '../assets/icons/explore/chevron-down.svg';
import chevronRightSmallIcon from '../assets/icons/explore/chevron-right-small.svg';
import locationIcon from '../assets/icons/explore/location.svg';
import searchIcon from '../assets/icons/explore/search.svg';
import starIcon from '../assets/icons/explore/star.svg';
import closeIcon from '../assets/icons/explore/close.svg';
import {
  EXPLORE_FILTERS,
  exploreFilterLabel,
  parseRegionFilterValue,
  readExploreFilters,
  toExploreSearchParams,
  type ExploreFilterKey,
  type ExploreFilters,
} from '../constants/exploreFilters';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { Spinner } from '../components/Spinner';
import { useRecentKeywords } from '../hooks/useRecentKeywords';
// 상단(뒤로가기·제목·검색창)은 일반검색 화면과 같은 스타일 사용
import searchStyles from './ExploreSearchPage.module.css';
import styles from './ExploreSearchResultPage.module.css';

// 첫 번째가 기본 정렬
// 리뷰 많은순은 서버가 지원하지 않음 (sort=reviewCount를 보내면 400)
const SORT_OPTIONS: { value: ExpertSort; label: string }[] = [
  { value: 'rating', label: '평점 높은순' },
  { value: 'latest', label: '최신순' },
];

// 한 번에 불러오는 전문가 수 (서버 최댓값 100)
const PAGE_SIZE = 20;

const SPECIALTY_BY_FIELD: Record<string, ExploreSpecialty> = {
  촬영: 'SHOOTING',
  편집: 'EDITING',
};

// 가격 선택지 → 서버 가격 범위 (원, 경계값 포함)
const PRICE_RANGES: Record<string, { minPrice?: number; maxPrice?: number }> = {
  '5만원 이하': { maxPrice: 50000 },
  '5~10만원': { minPrice: 50000, maxPrice: 100000 },
  '10~15만원': { minPrice: 100000, maxPrice: 150000 },
  '15~20만원': { minPrice: 150000, maxPrice: 200000 },
  '20만원 이상': { minPrice: 200000 },
};

// 경력 선택지 → 서버 경력 범위 (년, 경계값 포함). 경력은 정수라 'N년 미만'은 최대 N-1년
const CAREER_RANGES: Record<string, { minCareerYears?: number; maxCareerYears?: number }> = {
  '1년 미만': { maxCareerYears: 0 },
  '3년 미만': { maxCareerYears: 2 },
  '5년 미만': { maxCareerYears: 4 },
  '10년 미만': { maxCareerYears: 9 },
  '10년 이상': { minCareerYears: 10 },
};

type SearchCondition = Omit<ExpertSearchQuery, 'page' | 'size'>;

// 검색어 + 화면 필터 → 서버 조회 조건 (값이 없는 조건은 빼고 보냄)
function toSearchCondition(
  keyword: string,
  filters: ExploreFilters,
  sort: ExpertSort,
): SearchCondition {
  const [field] = filters.field ?? [];
  const [price] = filters.price ?? [];
  const [career] = filters.career ?? [];
  // 고른 시·군·구 코드 (서버에서 OR로 조회, 최대 20개)
  const regionCodes = (filters.region ?? []).flatMap(
    (value) => parseRegionFilterValue(value)?.regionCode ?? [],
  );
  return {
    keyword: keyword.trim() || undefined,
    specialty: field ? SPECIALTY_BY_FIELD[field] : undefined,
    regionCodes: regionCodes.length > 0 ? regionCodes : undefined,
    ...(price ? PRICE_RANGES[price] : {}),
    ...(career ? CAREER_RANGES[career] : {}),
    sort,
  };
}

type PriceCondition = Pick<SearchCondition, 'specialty' | 'minPrice' | 'maxPrice'>;

// 카드 가격: 검색한 분야의 기본 가격, 분야를 안 골랐으면 가장 낮은 기본 가격
// 가격 필터가 있으면 그 범위에 드는 분야 가격 중에서 고름 (서버는 분야 하나만 범위에 들어도 조회해서,
// 전체 최저가를 보여주면 5~10만원 검색에 3만원이 보일 수 있음)
function startingPrice(
  specialties: ExpertSummary['specialties'],
  { specialty, minPrice, maxPrice }: PriceCondition,
): number | undefined {
  const prices = specialties
    .filter(({ name }) => !specialty || name === specialty)
    .map(({ basePrice }) => basePrice);
  const inRange = prices.filter(
    (price) =>
      (minPrice === undefined || price >= minPrice) &&
      (maxPrice === undefined || price <= maxPrice),
  );
  // 범위에 드는 가격이 없으면(서버와 조건이 어긋난 경우) 기존처럼 최저가
  const candidates = inRange.length > 0 ? inRange : prices;
  return candidates.length > 0 ? Math.min(...candidates) : undefined;
}

// 예: 촬영·편집 · 졸업사진 / 프로필사진 (사진 스타일이 없으면 분야만)
function formatSpecialty({ specialties, photoStyles }: ExpertSummary): string {
  const fields = specialties.map(({ name }) => SPECIALTY_LABEL[name]).join('·');
  const styleNames = (photoStyles ?? []).map(({ name }) => name).join(' / ');
  return [fields, styleNames].filter(Boolean).join(' · ');
}

interface ExpertCardProps {
  expert: ExpertSummary;
  priceCondition: PriceCondition;
}

function ExpertCard({ expert, priceCondition }: ExpertCardProps) {
  const { expertId, nickname, profileImage, representativeImage, rating, reviewCount, regions } =
    expert;
  // 대표 포트폴리오 사진 → 없으면 프로필 사진. 못 불러오면(URL 만료 등) 빈 칸
  const imageUrl = representativeImage ?? profileImage;
  const [imageFailed, setImageFailed] = useState(false);
  const price = startingPrice(expert.specialties, priceCondition);
  const specialtyText = formatSpecialty(expert);
  const region = regions[0] && shortenRegionName(regions[0].name);

  return (
    <li className={styles.card}>
      {imageUrl && !imageFailed ? (
        <img
          className={styles.image}
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={`${styles.image} ${styles.imageEmpty}`} />
      )}

      <div className={styles.info}>
        <div className={styles.nameRow}>
          {/* TODO: "작가" 호칭을 붙일지 기획 회의 후 결정 (지금은 닉네임만) */}
          <span className={styles.name}>{nickname}</span>
          <span className={styles.rating}>
            <img src={starIcon} alt="" />
            <span aria-label={`평점 ${rating}`}>{rating.toFixed(1)}</span>
            <span className={styles.reviewCount} aria-label={`리뷰 ${reviewCount}개`}>
              ({reviewCount})
            </span>
          </span>
        </div>
        {specialtyText && <p className={styles.specialty}>{specialtyText}</p>}
        {region && (
          <p className={styles.region}>
            <img src={locationIcon} alt="" />
            {region}
          </p>
        )}
        {price !== undefined && <p className={styles.price}>{price.toLocaleString('ko-KR')}원~</p>}

        <Link to={`/explore/photographers/${expertId}`} className={styles.profileButton}>
          프로필 보기
          <img src={chevronRightSmallIcon} alt="" />
        </Link>
      </div>
    </li>
  );
}

type LoadStatus = 'loading' | 'done' | 'error' | 'invalid';

// 처음 불러올 때 채워 둘 작가 카드 수 (첫 화면을 채울 만큼)
const SKELETON_COUNT = 3;

// 작가 카드와 같은 크기의 불러오는 중 자리
function ExpertCardSkeleton() {
  return (
    <div className={styles.card}>
      <Skeleton width={111} height={146} radius={15} />
      <div className={styles.info}>
        <Skeleton width="60%" height={18} />
        <Skeleton width="45%" height={13} className={styles.skeletonLine} />
        <Skeleton width="50%" height={13} className={styles.skeletonLine} />
        <Skeleton width="40%" height={16} className={styles.skeletonLine} />
      </div>
    </div>
  );
}

interface ExpertResultsProps {
  condition: SearchCondition;
}

// 검색 결과 목록. 조건이 바뀌면 key가 바뀌어 새로 만들어지므로 항상 첫 페이지부터 조회
function ExpertResults({ condition }: ExpertResultsProps) {
  // 조건이 바뀌면 key로 새로 만들어지므로 처음 받은 조건을 그대로 씀
  const [fixedCondition] = useState(condition);
  const [experts, setExperts] = useState<ExpertSummary[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<LoadStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 화면을 떠나거나 조건이 바뀐 뒤 늦게 온 응답은 무시
    let ignore = false;
    fetchExperts({ ...fixedCondition, page, size: PAGE_SIZE })
      .then((result) => {
        if (ignore) return;
        setExperts((prev) => (page === 0 ? result.content : [...prev, ...result.content]));
        setLast(result.last);
        setStatus('done');
      })
      .catch((error: unknown) => {
        if (ignore) return;
        // 400: 화면이 만든 조건이 서버 규칙과 맞지 않음 → 같은 조건으로 다시 보내도 실패
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 500 · 네트워크 오류: 다시 시도
        const invalid = axios.isAxiosError(error) && error.response?.status === 400;
        setStatus(invalid ? 'invalid' : 'error');
      });
    return () => {
      ignore = true;
    };
  }, [fixedCondition, page, retryCount]);

  // 목록 끝이 화면에 보이면 다음 페이지 요청
  useEffect(() => {
    const trigger = moreTriggerRef.current;
    if (!trigger || status !== 'done' || last) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setStatus('loading');
        setPage((prev) => prev + 1);
      }
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [status, last]);

  const retry = () => {
    setStatus('loading');
    setRetryCount((prev) => prev + 1);
  };

  return (
    <>
      {experts.length > 0 && (
        <ul className={styles.list}>
          {experts.map((expert) => (
            <ExpertCard key={expert.expertId} expert={expert} priceCondition={fixedCondition} />
          ))}
        </ul>
      )}

      {/* 처음 불러올 때는 작가 카드 모양, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && experts.length === 0 && (
        <SkeletonGroup label="작가 목록을 불러오는 중" className={styles.list}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <ExpertCardSkeleton key={index} />
          ))}
        </SkeletonGroup>
      )}
      {status === 'loading' && experts.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 목록을 불러오는 중" />
        </div>
      )}

      {status === 'invalid' && (
        <p className={styles.status} role="alert">
          검색 조건을 확인해 주세요.
        </p>
      )}

      {status === 'error' && (
        <div className={styles.status} role="alert">
          <p>
            {experts.length > 0 ? '다음 목록을 불러오지 못했어요.' : '목록을 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && experts.length === 0 && (
        <p className={styles.status}>조건에 맞는 작가가 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </>
  );
}

export function ExploreSearchResultPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const keyword = searchParams.get('q') ?? '';
  const filters = readExploreFilters(searchParams);
  // 일반검색에서 선택한 필터 값 (분야 → 지역 → 가격 → 경력 순)
  const appliedFilters = EXPLORE_FILTERS.flatMap(({ key }) =>
    (filters[key] ?? []).map((value) => ({ key, value })),
  );

  // 조건 하나 지우기 (검색어와 나머지 조건은 유지) → 결과는 새 조건으로 다시 조회
  const removeFilter = (key: ExploreFilterKey, value: string) => {
    const next = { ...filters, [key]: (filters[key] ?? []).filter((v) => v !== value) };
    setSearchParams(toExploreSearchParams(next, keyword), { replace: true });
  };
  const [query, setQuery] = useState(keyword);
  const { addRecent } = useRecentKeywords();

  // 다른 검색어로 다시 검색 (뒤로가기 시 일반검색 화면으로 가도록 replace)
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    addRecent(trimmed);
    navigate(`/explore/results?${toExploreSearchParams(filters, trimmed)}`, { replace: true });
  };

  // 정렬은 서버에서 (평점 높은순: 평점 → 리뷰 수 순)
  const [sort, setSort] = useState<ExpertSort>('rating');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  const condition = toSearchCondition(keyword, filters, sort);

  // 정렬 메뉴 바깥을 누르면 닫기
  useEffect(() => {
    if (!sortOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!sortRef.current?.contains(event.target as Node)) setSortOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [sortOpen]);

  return (
    <main className={styles.page}>
      <header className={searchStyles.header}>
        {/* 뒤로 가도 선택한 필터 유지 */}
        <Link
          to={`/explore/search?${toExploreSearchParams(filters)}`}
          className={searchStyles.back}
          aria-label="뒤로 가기"
        >
          <img src={backIcon} alt="" />
        </Link>
        <h1 className={searchStyles.title}>SEARCH</h1>
      </header>

      <form className={searchStyles.searchBox} role="search" onSubmit={handleSubmit}>
        <img src={searchIcon} alt="" />
        <input
          type="search"
          className={searchStyles.searchInput}
          placeholder="작가, 사진 스타일을 검색해 보세요"
          aria-label="검색어"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>

      {/* 선택한 조건이 있을 때만 표시 */}
      {appliedFilters.length > 0 && (
        <ul className={styles.filters} aria-label="적용된 필터">
          {appliedFilters.map(({ key, value }) => (
            <li key={`${key}-${value}`} className={styles.filter}>
              {exploreFilterLabel(key, value)}
              <button
                type="button"
                className={styles.filterRemove}
                aria-label={`${exploreFilterLabel(key, value)} 조건 삭제`}
                onClick={() => removeFilter(key, value)}
              >
                <img src={closeIcon} alt="" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.resultHeader}>
        <h2 className={styles.resultTitle}>검색 결과</h2>
        <div className={styles.sortWrapper} ref={sortRef}>
          <button
            type="button"
            className={sortOpen ? `${styles.sort} ${styles.sortOpen}` : styles.sort}
            aria-haspopup="listbox"
            aria-expanded={sortOpen}
            onClick={() => setSortOpen((prev) => !prev)}
          >
            {SORT_OPTIONS.find(({ value }) => value === sort)?.label}
            <img src={chevronDownIcon} alt="" />
          </button>
          {sortOpen && (
            <ul className={styles.sortMenu} role="listbox" aria-label="정렬">
              {SORT_OPTIONS.map(({ value, label }) => (
                <li key={value} role="option" aria-selected={sort === value}>
                  <button
                    type="button"
                    className={
                      sort === value
                        ? `${styles.sortOption} ${styles.sortOptionSelected}`
                        : styles.sortOption
                    }
                    onClick={() => {
                      setSort(value);
                      setSortOpen(false);
                    }}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ExpertResults key={JSON.stringify(condition)} condition={condition} />
    </main>
  );
}
