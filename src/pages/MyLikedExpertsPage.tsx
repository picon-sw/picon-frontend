import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { SPECIALTY_LABEL, type ExploreSpecialty } from '../api/explore';
import {
  addFavorite,
  fetchMyFavorites,
  removeFavorite,
  type FavoriteExpert,
  type FavoriteTabCounts,
} from '../api/favorites';
import heartFilledIcon from '../assets/icons/my/heart-filled.svg';
import heartOutlineIcon from '../assets/icons/my/heart-outline.svg';
import starOnIcon from '../assets/icons/request/star-on.svg';
import { FilterChips } from '../components/FilterChips';
import { PageHeader } from '../components/PageHeader';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { Spinner } from '../components/Spinner';
import styles from './MyLikedExpertsPage.module.css';

type ExpertField = 'shoot' | 'edit';
type Filter = 'all' | ExpertField;

const SPECIALTY_BY_FILTER: Record<ExpertField, ExploreSpecialty> = {
  shoot: 'SHOOTING',
  edit: 'EDITING',
};

// 배지는 항상 촬영 → 편집 순 (서버 배열은 이름순이라 편집이 먼저 옴)
const BADGE_ORDER: { specialty: ExploreSpecialty; field: ExpertField }[] = [
  { specialty: 'SHOOTING', field: 'shoot' },
  { specialty: 'EDITING', field: 'edit' },
];

// 한 번에 불러오는 전문가 수 (2열이라 짝수, 서버 최댓값 100)
const PAGE_SIZE = 20;

// 카드에 보여주는 사진 스타일 태그 수 (Figma 예시 기준)
const MAX_TAGS = 2;

// 촬영 · 편집 탭은 그 분야 기본 가격, 전체 탭은 등록 분야 중 최저가(startingPrice)
// 가격이 없거나(null) 음수면 null → 가격 줄을 숨김. 0원은 그대로 표시
function cardPrice(expert: FavoriteExpert, filter: Filter): number | null {
  const price =
    filter === 'all'
      ? expert.startingPrice
      : (expert.specialties.find(({ name }) => name === SPECIALTY_BY_FILTER[filter])?.basePrice ??
        null);
  return price !== null && price >= 0 ? price : null;
}

function emptyMessage(filter: Filter, tabCounts: FavoriteTabCounts | null): string {
  if (filter === 'all' || !tabCounts || tabCounts.all === 0) return '찜한 전문가가 없어요.';
  return `찜한 ${filter === 'shoot' ? '촬영' : '편집'} 전문가가 없어요.`;
}

interface LikedExpertCardProps {
  expert: FavoriteExpert;
  filter: Filter;
  liked: boolean;
  saving: boolean;
  onToggleLike: (expert: FavoriteExpert) => void;
}

function LikedExpertCard({ expert, filter, liked, saving, onToggleLike }: LikedExpertCardProps) {
  const { expertId, nickname, representativeImage, rating, reviewCount, photoStyles } = expert;
  // 대표 사진이 없거나 못 불러오면(Pre-signed URL 만료 등) 회색 빈 칸
  const [imageFailed, setImageFailed] = useState(false);
  const badges = BADGE_ORDER.filter(({ specialty }) =>
    expert.specialties.some(({ name }) => name === specialty),
  );
  const tags = photoStyles.slice(0, MAX_TAGS);
  const price = cardPrice(expert, filter);

  return (
    <li className={styles.card}>
      <Link to={`/explore/photographers/${expertId}`} className={styles.cardLink}>
        <div className={styles.imageWrap}>
          {representativeImage && !imageFailed && (
            <img
              className={styles.image}
              src={representativeImage}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <div className={styles.nameRow}>
          {/* TODO: "작가" 호칭을 붙일지 기획 회의 후 결정 (지금은 닉네임만) */}
          <span className={styles.name}>{nickname}</span>
          {badges.map(({ specialty, field }) => (
            <span key={specialty} className={`${styles.field} ${styles[`field_${field}`]}`}>
              {SPECIALTY_LABEL[specialty]}
            </span>
          ))}
        </div>
        <p
          className={styles.rating}
          aria-label={`평점 ${rating.toFixed(1)}, 리뷰 ${reviewCount}개`}
        >
          <img src={starOnIcon} alt="" />
          {rating.toFixed(1)} ({reviewCount})
        </p>
        {tags.length > 0 && (
          <p className={styles.tags}>{tags.map(({ name }) => `#${name}`).join(' ')}</p>
        )}
        {price !== null && <p className={styles.price}>{price.toLocaleString('ko-KR')}원~</p>}
      </Link>
      {/* 링크 안에 버튼을 넣을 수 없어 카드 위에 겹쳐 둠 (사진 오른쪽 위) */}
      <button
        type="button"
        className={styles.heart}
        aria-pressed={liked}
        aria-label={liked ? `${nickname} 찜 해제` : `${nickname} 찜하기`}
        disabled={saving}
        onClick={() => onToggleLike(expert)}
      >
        <img src={liked ? heartFilledIcon : heartOutlineIcon} alt="" />
      </button>
    </li>
  );
}

// 찜 목록을 받기 전: 찜 카드와 같은 크기의 자리 (2열 4개)
function LikedExpertsSkeleton() {
  return (
    <SkeletonGroup label="찜한 전문가를 불러오는 중" className={styles.grid}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={styles.card}>
          <Skeleton radius={12} className={styles.imageWrap} />
          <Skeleton width="60%" height={16} className={styles.skeletonLine} />
          <Skeleton width="40%" height={13} className={styles.skeletonLine} />
        </div>
      ))}
    </SkeletonGroup>
  );
}

type ListStatus = 'loading' | 'done' | 'error';

interface LikedExpertListProps {
  filter: Filter;
  tabCounts: FavoriteTabCounts | null;
  onTabCounts: (tabCounts: FavoriteTabCounts) => void;
  onToast: (message: string) => void;
}

// 한 탭의 찜 목록. 탭이 바뀌면 key로 새로 만들어져 첫 페이지부터 조회
function LikedExpertList({ filter, tabCounts, onTabCounts, onToast }: LikedExpertListProps) {
  const [experts, setExperts] = useState<FavoriteExpert[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<ListStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  // 하트를 누른 뒤의 찜 상태 (전문가별). 누르기 전에는 응답의 isFavorite
  // 해제해도 카드와 탭 숫자는 그대로 두고, 다시 들어오면 서버 목록으로 갱신
  const [likedOverride, setLikedOverride] = useState<Record<number, boolean>>({});
  const [savingIds, setSavingIds] = useState<number[]>([]);

  useEffect(() => {
    // 탭을 바꾼 뒤 늦게 온 응답은 무시
    let ignore = false;
    fetchMyFavorites({
      specialty: filter === 'all' ? undefined : SPECIALTY_BY_FILTER[filter],
      page,
      size: PAGE_SIZE,
    })
      .then((result) => {
        if (ignore) return;
        setExperts((prev) => (page === 0 ? result.content : [...prev, ...result.content]));
        setLast(result.last);
        setStatus('done');
        onTabCounts(result.tabCounts);
      })
      .catch(() => {
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 400 · 500 · 네트워크 오류: 다시 시도
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [filter, page, retryCount, onTabCounts]);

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

  const isLiked = (expert: FavoriteExpert) => likedOverride[expert.expertId] ?? expert.isFavorite;

  // 찜 해제 · 다시 찜. 성공한 뒤에 하트를 바꾸고, 요청 중에는 다시 누를 수 없음
  const toggleLike = async (expert: FavoriteExpert) => {
    const { expertId } = expert;
    if (savingIds.includes(expertId)) return;
    const next = !isLiked(expert);
    setSavingIds((prev) => [...prev, expertId]);
    try {
      if (next) await addFavorite(expertId);
      else await removeFavorite(expertId);
      setLikedOverride((prev) => ({ ...prev, [expertId]: next }));
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
      if (status === 401) return;
      // 이미 찜한 작가 → 원하는 상태가 이미 된 것이므로 채워진 하트로
      if (next && status === 409) setLikedOverride((prev) => ({ ...prev, [expertId]: true }));
      else if (next && status === 404) onToast('작가 정보를 찾을 수 없어요.');
      else
        onToast(
          next
            ? '찜하지 못했어요. 다시 시도해 주세요.'
            : '찜을 해제하지 못했어요. 다시 시도해 주세요.',
        );
    } finally {
      setSavingIds((prev) => prev.filter((id) => id !== expertId));
    }
  };

  return (
    <>
      {experts.length > 0 && (
        <ul className={styles.grid}>
          {experts.map((expert) => (
            <LikedExpertCard
              key={expert.expertId}
              expert={expert}
              filter={filter}
              liked={isLiked(expert)}
              saving={savingIds.includes(expert.expertId)}
              onToggleLike={toggleLike}
            />
          ))}
        </ul>
      )}

      {/* 처음 불러올 때는 카드 모양, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && experts.length === 0 && <LikedExpertsSkeleton />}
      {status === 'loading' && experts.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 목록을 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.status} role="alert">
          <p>
            {experts.length > 0
              ? '다음 목록을 불러오지 못했어요.'
              : '찜한 전문가를 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && experts.length === 0 && (
        <p className={styles.empty}>{emptyMessage(filter, tabCounts)}</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </>
  );
}

// 찜한 전문가 (나의 활동 → 찜한 전문가)
export function MyLikedExpertsPage() {
  const [filter, setFilter] = useState<Filter>('all');
  // 전체 · 촬영 · 편집 숫자. 어느 탭 응답이든 전체 찜 기준으로 옴 (첫 응답 전에는 null)
  const [tabCounts, setTabCounts] = useState<FavoriteTabCounts | null>(null);

  // 안내 문구는 2초 뒤 사라짐
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <main className={styles.page}>
      <PageHeader title="찜한 전문가" backTo="/my/activity" />

      {/* 숫자를 받기 전에는 칩을 그리지 않음 (0으로 깜빡이지 않게) */}
      <div className={styles.filters}>
        {tabCounts && (
          <FilterChips
            options={[
              { value: 'all', label: '전체', count: tabCounts.all },
              { value: 'shoot', label: '촬영', count: tabCounts.shooting },
              { value: 'edit', label: '편집', count: tabCounts.editing },
            ]}
            value={filter}
            onChange={setFilter}
            sortLabel="최근 찜한 순"
          />
        )}
      </div>

      <LikedExpertList
        key={filter}
        filter={filter}
        tabCounts={tabCounts}
        onTabCounts={setTabCounts}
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
