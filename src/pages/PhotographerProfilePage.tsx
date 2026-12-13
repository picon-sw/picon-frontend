import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  fetchExpertDetail,
  fetchExpertPortfolio,
  fetchExpertReviews,
  SPECIALTY_LABEL,
  type ExpertDetail,
  type ExpertPortfolioImage,
  type ExpertReview,
  type ExpertReviewSort,
} from '../api/explore';
import { addFavorite, removeFavorite } from '../api/favorites';
import { shortenRegionName } from '../api/places';
import backIcon from '../assets/icons/request/arrow-left.svg';
import starIcon from '../assets/icons/explore/star.svg';
import aiSparkleIcon from '../assets/icons/profile/ai-sparkle.svg';
import heartFilledIcon from '../assets/icons/my/heart-filled.svg';
import heartIcon from '../assets/icons/profile/heart-black.svg';
import starFilledIcon from '../assets/icons/profile/star-filled.svg';
import starLargeIcon from '../assets/icons/profile/star-large.svg';
import userIcon from '../assets/icons/profile/user.svg';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { SortDropdown } from '../components/SortDropdown';
import { Spinner } from '../components/Spinner';
import styles from './PhotographerProfilePage.module.css';

type ProfileTab = 'portfolio' | 'review';

const REVIEW_SORT_OPTIONS: { value: ExpertReviewSort; label: string }[] = [
  { value: 'latest', label: '최신순' },
  { value: 'ratingHigh', label: '별점 높은순' },
  { value: 'ratingLow', label: '별점 낮은순' },
];

// 포트폴리오 한 번에 불러오는 사진 수 (2열이라 짝수, 서버 최댓값 100)
const PORTFOLIO_PAGE_SIZE = 20;

// 리뷰 한 번에 불러오는 수 (서버 기본값과 같음)
const REVIEW_PAGE_SIZE = 20;

// 닉네임이 없는 회원 · 탈퇴한 회원 (서버가 둘을 구분하지 않음)
const UNKNOWN_REVIEWER = '알 수 없음';

const SEOUL_DATE_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// 서버 시각(UTC) → 한국 날짜 (예: 2026-11-26T15:30:00Z → 2026.11.27). 잘못된 값이면 빈 문자열
function formatReviewDate(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  const parts = SEOUL_DATE_FORMAT.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}.${part('month')}.${part('day')}`;
}

// 없거나 공백뿐이면 null (그 줄을 숨김)
function textOrNull(value: string | null): string | null {
  return value?.trim() ? value : null;
}

// 예: 촬영 / 촬영·편집
function formatFields({ specialties }: ExpertDetail): string {
  return specialties.map(({ name }) => SPECIALTY_LABEL[name]).join('·');
}

// 예: 촬영 · 졸업사진 / 프로필사진 (사진 스타일이 없으면 분야만)
function formatSpecialtyLine(expert: ExpertDetail): string {
  const styleNames = expert.photoStyles.map(({ name }) => name).join(' / ');
  return [formatFields(expert), styleNames].filter(Boolean).join(' · ');
}

// 가격대: 가장 낮은 분야 기본 가격 (예: 80,000원~)
// TODO: 촬영·편집 가격이 둘 다 있을 때 어느 값을 보여줄지 기획 확정 후 반영
function formatPriceRange({ specialties }: ExpertDetail): string {
  if (specialties.length === 0) return '-';
  const price = Math.min(...specialties.map(({ basePrice }) => basePrice));
  return `${price.toLocaleString('ko-KR')}원~`;
}

function formatCareer({ careerYears }: ExpertDetail): string {
  return careerYears < 1 ? '1년 미만' : `${careerYears}년`;
}

// 첫 번째 활동 지역 (예: 서울 강남구). 지역 코드순이라 대표 지역이라는 뜻은 아님
function formatRegion({ regions }: ExpertDetail): string {
  return regions[0] ? shortenRegionName(regions[0].name) : '-';
}

// 주소의 작가 id가 양의 정수가 아니면 서버도 400이라 요청하지 않음
function parseExpertId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

interface ProfileAvatarProps {
  imageUrl: string | null;
}

// 프로필 사진이 없거나 못 불러오면(Pre-signed URL 만료 등) 빈 동그라미
function ProfileAvatar({ imageUrl }: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);
  return imageUrl && !failed ? (
    <img className={styles.avatar} src={imageUrl} alt="" onError={() => setFailed(true)} />
  ) : (
    <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
  );
}

interface PortfolioItemProps {
  imageUrl: string;
}

// 사진을 못 불러오면(Pre-signed URL 만료 등) 테두리만 있는 빈 칸
function PortfolioItem({ imageUrl }: PortfolioItemProps) {
  const [failed, setFailed] = useState(false);
  return (
    <li className={failed ? `${styles.portfolioItem} ${styles.imageEmpty}` : styles.portfolioItem}>
      {!failed && <img src={imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />}
    </li>
  );
}

// 포트폴리오 사진 칸과 같은 비율의 불러오는 중 자리
function PortfolioSkeleton() {
  return (
    <SkeletonGroup label="포트폴리오를 불러오는 중" className={styles.portfolio}>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} radius={15} className={styles.portfolioItem} />
      ))}
    </SkeletonGroup>
  );
}

// 작가 정보를 받기 전: 프로필 · 탭 · 포트폴리오 자리
function ProfileSkeleton() {
  return (
    <SkeletonGroup label="작가 정보를 불러오는 중">
      <div className={styles.profile}>
        <Skeleton width={130} height={130} radius="50%" className={styles.avatar} />
        <div className={styles.info}>
          <Skeleton width="55%" height={26} />
          <Skeleton width="35%" height={16} className={styles.skeletonLine} />
          <Skeleton width="70%" height={14} className={styles.skeletonLine} />
          <Skeleton width="90%" height={60} className={styles.skeletonLine} />
        </div>
      </div>
      <div className={styles.tabs}>
        <Skeleton width="90%" height={30} />
        <Skeleton width="90%" height={30} />
      </div>
      <div className={styles.portfolio}>
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} radius={15} className={styles.portfolioItem} />
        ))}
      </div>
    </SkeletonGroup>
  );
}

type PortfolioStatus = 'loading' | 'done' | 'error';

interface PortfolioTabProps {
  expertId: number;
  hidden: boolean;
}

// 포트폴리오 탭. 리뷰 탭에 갔다 와도 받은 사진을 유지하도록 숨기기만 함
// 작가가 바뀌면 key로 새로 만들어져 첫 페이지부터 조회
function PortfolioTab({ expertId, hidden }: PortfolioTabProps) {
  const [images, setImages] = useState<ExpertPortfolioImage[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<PortfolioStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 화면을 떠난 뒤 늦게 온 응답은 무시
    let ignore = false;
    fetchExpertPortfolio(expertId, { page, size: PORTFOLIO_PAGE_SIZE })
      .then((result) => {
        if (ignore) return;
        setImages((prev) => (page === 0 ? result.content : [...prev, ...result.content]));
        setLast(result.last);
        setStatus('done');
      })
      .catch(() => {
        // 404 · 400은 상세 정보도 같은 결과라 화면 전체가 '찾을 수 없음'으로 바뀜
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 500 · 네트워크 오류: 다시 시도
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [expertId, page, retryCount]);

  // 목록 끝이 화면에 보이면 다음 페이지 요청 (숨겨진 동안은 보이지 않아 요청하지 않음)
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
    <div hidden={hidden}>
      {images.length > 0 && (
        <ul className={styles.portfolio} aria-label="포트폴리오">
          {images.map(({ imageId, imageUrl }) => (
            <PortfolioItem key={imageId} imageUrl={imageUrl} />
          ))}
        </ul>
      )}

      {/* 처음 불러올 때는 사진 칸 모양, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && images.length === 0 && <PortfolioSkeleton />}
      {status === 'loading' && images.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 사진을 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.tabStatus} role="alert">
          <p>
            {images.length > 0
              ? '다음 사진을 불러오지 못했어요.'
              : '포트폴리오를 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && images.length === 0 && (
        <p className={styles.tabStatus}>아직 등록된 포트폴리오가 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </div>
  );
}

// 리뷰를 받기 전: 리뷰 한 줄과 같은 크기의 자리
function ReviewSkeleton() {
  return (
    <SkeletonGroup label="리뷰를 불러오는 중" className={styles.reviewList}>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={styles.review}>
          <Skeleton width={32} height={32} radius="50%" />
          <div className={styles.reviewBody}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="30%" height={12} className={styles.skeletonLine} />
            <Skeleton width="85%" height={13} className={styles.skeletonLine} />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}

type ReviewListStatus = 'loading' | 'done' | 'error';

interface ReviewListProps {
  expertId: number;
  sort: ExpertReviewSort;
}

// 리뷰 목록 (서버가 정렬해서 줌). 리뷰 탭을 열 때마다 첫 페이지부터 조회
function ReviewList({ expertId, sort }: ReviewListProps) {
  const [reviews, setReviews] = useState<ExpertReview[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<ReviewListStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 탭 · 정렬을 바꾼 뒤 늦게 온 응답은 무시
    let ignore = false;
    fetchExpertReviews(expertId, { sort, page, size: REVIEW_PAGE_SIZE })
      .then((result) => {
        if (ignore) return;
        setReviews((prev) => (page === 0 ? result.content : [...prev, ...result.content]));
        setLast(result.last);
        setStatus('done');
      })
      .catch(() => {
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 404(작가 없음)는 상세 정보를 받은 뒤라 드묾 → 500 · 네트워크 오류와 같이 다시 시도
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [expertId, sort, page, retryCount]);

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
      {reviews.length > 0 && (
        <ul className={styles.reviewList}>
          {reviews.map(
            ({ reviewId, reviewerNickname, rating, createdAt, serviceName, reviewContent }) => {
              const service = textOrNull(serviceName);
              const content = textOrNull(reviewContent);
              return (
                <li key={reviewId} className={styles.review}>
                  <img className={styles.reviewUser} src={userIcon} alt="" />
                  <div className={styles.reviewBody}>
                    <div className={styles.reviewTop}>
                      <span className={styles.reviewNickname}>
                        {textOrNull(reviewerNickname) ?? UNKNOWN_REVIEWER}
                      </span>
                      <time className={styles.reviewDate} dateTime={createdAt}>
                        {formatReviewDate(createdAt)}
                      </time>
                    </div>
                    <Stars rating={rating} />
                    {/* 서비스명 · 내용이 없으면 그 줄만 숨김 */}
                    {service && <p className={styles.reviewService}>{service}</p>}
                    {content && <p className={styles.reviewContent}>{content}</p>}
                  </div>
                </li>
              );
            },
          )}
        </ul>
      )}

      {/* 처음 불러올 때는 리뷰 모양, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && reviews.length === 0 && <ReviewSkeleton />}
      {status === 'loading' && reviews.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 리뷰를 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.tabStatus} role="alert">
          <p>
            {reviews.length > 0 ? '다음 리뷰를 불러오지 못했어요.' : '리뷰를 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && reviews.length === 0 && (
        <p className={styles.tabStatus}>아직 작성된 리뷰가 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </>
  );
}

// 작가 id별 조회 결과. 지금 주소의 id와 다르면 불러오는 중으로 봄
type DetailState =
  | { expertId: number; status: 'done'; expert: ExpertDetail }
  | { expertId: number; status: 'notFound' | 'error' };

interface StarsProps {
  rating: number;
}

// 별점만큼 채운 별 (Figma처럼 빈 별은 표시하지 않음)
function Stars({ rating }: StarsProps) {
  return (
    <span className={styles.stars} aria-label={`별점 ${rating.toFixed(1)}`}>
      {Array.from({ length: Math.round(rating) }, (_, index) => (
        <img key={index} src={starFilledIcon} alt="" />
      ))}
      <span className={styles.starsValue} aria-hidden="true">
        {rating.toFixed(1)}
      </span>
    </span>
  );
}

export function PhotographerProfilePage() {
  const { photographerId } = useParams();
  const expertId = parseExpertId(photographerId);
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<ProfileTab>('portfolio');
  const [reviewSort, setReviewSort] = useState<ExpertReviewSort>('latest');
  const [detail, setDetail] = useState<DetailState | null>(null);
  // 다시 시도할 때 같은 작가를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (expertId === null) return;
    // 다른 작가 프로필로 넘어간 뒤 늦게 온 응답은 무시
    let ignore = false;
    fetchExpertDetail(expertId)
      .then((expert) => {
        if (!ignore) setDetail({ expertId, status: 'done', expert });
      })
      .catch((error: unknown) => {
        if (ignore) return;
        // 404: 없거나 조회할 수 없는 작가, 400: 잘못된 id → 찾을 수 없음 화면
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 500 · 네트워크 오류: 다시 시도
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        const notFound = status === 404 || status === 400;
        setDetail({ expertId, status: notFound ? 'notFound' : 'error' });
      });
    return () => {
      ignore = true;
    };
  }, [expertId, retryCount]);

  const current = detail && detail.expertId === expertId ? detail : null;
  const loadedExpert = current?.status === 'done' ? current.expert : null;

  // 하트를 누른 뒤의 찜 상태 (작가별). 누르기 전에는 상세 API의 isFavorite
  const [favorite, setFavorite] = useState<{ expertId: number; value: boolean } | null>(null);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const isFavorite =
    loadedExpert !== null &&
    (favorite?.expertId === loadedExpert.expertId ? favorite.value : loadedExpert.isFavorite);

  // 안내 문구는 2초 뒤 사라짐
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 찜 추가 · 해제. 성공한 뒤에 하트 모양을 바꾸고, 요청 중에는 다시 누를 수 없음
  const toggleFavorite = async () => {
    if (!loadedExpert || savingFavorite) return;
    const targetId = loadedExpert.expertId;
    const next = !isFavorite;
    setSavingFavorite(true);
    try {
      if (next) await addFavorite(targetId);
      else await removeFavorite(targetId);
      setFavorite({ expertId: targetId, value: next });
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
      if (status === 401) return;
      // 이미 찜한 작가 → 원하는 상태가 이미 된 것이므로 채워진 하트로
      if (next && status === 409) setFavorite({ expertId: targetId, value: true });
      else if (next && status === 400) setToast('내 프로필은 찜할 수 없어요.');
      else if (next && status === 404) setToast('작가 정보를 찾을 수 없어요.');
      else
        setToast(
          next
            ? '찜하지 못했어요. 다시 시도해 주세요.'
            : '찜을 해제하지 못했어요. 다시 시도해 주세요.',
        );
    } finally {
      setSavingFavorite(false);
    }
  };

  // 들어온 화면으로 돌아가기. 주소로 바로 들어온 경우(이전 화면 없음)는 탐색 메인으로
  const goBack = () => {
    if (location.key === 'default') navigate('/explore');
    else navigate(-1);
  };

  const retry = () => {
    setDetail(null);
    setRetryCount((prev) => prev + 1);
  };

  const header = (
    <header className={styles.header}>
      <button type="button" className={styles.back} aria-label="뒤로 가기" onClick={goBack}>
        <img src={backIcon} alt="" />
      </button>
      <h1 className={styles.title}>SEARCH</h1>
      {/* 작가 정보를 받기 전 · 요청 중에는 누를 수 없음 */}
      <button
        type="button"
        className={styles.like}
        aria-label={isFavorite ? '찜 해제' : '찜하기'}
        aria-pressed={isFavorite}
        disabled={!loadedExpert || savingFavorite}
        onClick={toggleFavorite}
      >
        <img src={isFavorite ? heartFilledIcon : heartIcon} alt="" />
      </button>
    </header>
  );

  if (expertId === null || current?.status === 'notFound') {
    return (
      <main className={styles.notFound}>
        <p>작가 정보를 찾을 수 없어요.</p>
        <Link to="/explore">탐색으로 돌아가기</Link>
      </main>
    );
  }

  // 불러오는 중(current 없음) · 에러
  if (current?.status !== 'done') {
    return (
      <main className={styles.page}>
        {header}
        {current ? (
          <div className={styles.status} role="alert">
            <p>작가 정보를 불러오지 못했어요.</p>
            <button type="button" className={styles.retryButton} onClick={retry}>
              다시 시도
            </button>
          </div>
        ) : (
          <ProfileSkeleton />
        )}
      </main>
    );
  }

  const { expert } = current;
  const { nickname, rating, reviewCount, introduction, reviewSummary, profileImage } = expert;

  // TODO: 지정 의뢰 생성 API가 생기면 expertId를 넘겨 바로 의뢰 (지금은 일반 의뢰로 이동)
  const requestDirectly = () => {
    navigate('/requests/new');
  };

  const tabs: { value: ProfileTab; label: string }[] = [
    { value: 'portfolio', label: '포트폴리오' },
    { value: 'review', label: `리뷰(${reviewCount})` },
  ];

  return (
    <main className={styles.page}>
      {header}

      <section className={styles.profile}>
        <ProfileAvatar key={profileImage ?? 'none'} imageUrl={profileImage} />

        <div className={styles.info}>
          {/* TODO: "작가" 호칭을 붙일지 기획 회의 후 결정 (지금은 닉네임만) */}
          <p className={styles.name}>{nickname}</p>
          <p className={styles.rating}>
            <img src={starIcon} alt="" />
            <span aria-label={`평점 ${rating}`}>{rating.toFixed(1)}</span>
            <span className={styles.reviewCount} aria-label={`리뷰 ${reviewCount}개`}>
              ({reviewCount})
            </span>
          </p>
          <p className={styles.specialty}>{formatSpecialtyLine(expert)}</p>

          <dl className={styles.details}>
            <div>
              <dt>분야</dt>
              <dd>{formatFields(expert) || '-'}</dd>
            </div>
            <div>
              <dt>가격대</dt>
              <dd>{formatPriceRange(expert)}</dd>
            </div>
            <div>
              <dt>경력</dt>
              <dd>{formatCareer(expert)}</dd>
            </div>
            <div>
              <dt>지역</dt>
              <dd>{formatRegion(expert)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {introduction && <p className={styles.introduction}>{introduction}</p>}

      <div className={styles.tabs} role="tablist">
        {tabs.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <PortfolioTab key={expert.expertId} expertId={expert.expertId} hidden={tab !== 'portfolio'} />

      {tab === 'review' && (
        <section className={styles.reviewSection} aria-label="리뷰">
          <p className={styles.reviewSummary}>
            <img src={starLargeIcon} alt="" />
            <strong>{rating.toFixed(1)}</strong>
            <span>리뷰 {reviewCount}개</span>
          </p>

          {/* 아직 요약이 없으면(null) 상자를 숨김 */}
          {reviewSummary && (
            <div className={styles.aiSummary}>
              <p className={styles.aiTitle}>
                <img src={aiSparkleIcon} alt="" />
                AI 리뷰 요약
              </p>
              <p className={styles.aiText}>{reviewSummary}</p>
            </div>
          )}

          <div className={styles.reviewHeader}>
            <h2 className={styles.reviewTitle}>사용자 리뷰</h2>
            <SortDropdown
              options={REVIEW_SORT_OPTIONS}
              value={reviewSort}
              onChange={setReviewSort}
              label="리뷰 정렬"
            />
          </div>

          {/* 정렬이 바뀌면 key로 새로 만들어져 첫 페이지부터 조회 */}
          <ReviewList
            key={`${expert.expertId}-${reviewSort}`}
            expertId={expert.expertId}
            sort={reviewSort}
          />
        </section>
      )}

      {/* 하단바 바로 위에 고정 */}
      {/* 바로 의뢰하기 (지정 의뢰 API가 생기기 전까지는 일반 의뢰로 이동) */}
      <div className={styles.actions}>
        <button type="button" className={styles.requestButton} onClick={requestDirectly}>
          바로 의뢰하기
        </button>
      </div>

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}
    </main>
  );
}
