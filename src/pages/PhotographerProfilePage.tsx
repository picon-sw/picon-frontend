import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { fetchExpertDetail, SPECIALTY_LABEL, type ExpertDetail } from '../api/explore';
import { shortenRegionName } from '../api/places';
import backIcon from '../assets/icons/request/arrow-left.svg';
import starIcon from '../assets/icons/explore/star.svg';
import aiSparkleIcon from '../assets/icons/profile/ai-sparkle.svg';
import heartIcon from '../assets/icons/profile/heart-black.svg';
import starFilledIcon from '../assets/icons/profile/star-filled.svg';
import starLargeIcon from '../assets/icons/profile/star-large.svg';
import userIcon from '../assets/icons/profile/user.svg';
import { SortDropdown } from '../components/SortDropdown';
import { DEMO_PORTFOLIO_IMAGES } from '../constants/demoImages';
import styles from './PhotographerProfilePage.module.css';

type ProfileTab = 'portfolio' | 'review';
type ReviewSort = 'latest' | 'ratingHigh' | 'ratingLow';

interface Review {
  id: number;
  // 리뷰 작성자 닉네임 (아이디는 노출하지 않음)
  nickname: string;
  rating: number;
  // YYYY.MM.DD
  date: string;
  service: string;
  content: string;
}

const REVIEW_SORT_OPTIONS: { value: ReviewSort; label: string }[] = [
  { value: 'latest', label: '최신순' },
  { value: 'ratingHigh', label: '별점 높은순' },
  { value: 'ratingLow', label: '별점 낮은순' },
];

// TODO: 리뷰 목록 API(/experts/{id}/reviews) 연동 시 교체 (임시 데이터 — Figma 예시)
const SAMPLE_REVIEWS: Review[] = [
  {
    id: 1,
    nickname: '하루',
    rating: 5,
    date: '2027.02.25',
    service: '졸업사진 촬영',
    content:
      '처음 촬영하는 거라 긴장했는데 포즈를 친절하게 알려주셔서 편하게 촬영했어요!! 사진도 자연스럽게 나와서 정말 만족합니다.',
  },
  {
    id: 2,
    nickname: '하늘',
    rating: 4,
    date: '2026.11.07',
    service: '프로필사진 촬영',
    content:
      '원하는 분위기를 잘 반영해 주셨고 촬영 내내 친절하셨어요. 보정 결과물도 마음에 들고 다음에도 이용하고 싶어요!',
  },
  {
    id: 3,
    nickname: '보라',
    rating: 5,
    date: '2026.10.30',
    service: '졸업사진 촬영',
    content:
      '촬영 장소도 잘 추천해 주시고 다양한 구도로 찍어주셔서 좋았어요ㅜㅜ 결과물도 만족스럽습니다!',
  },
];

// TODO: 포트폴리오 API(/experts/{id}/images) 연동 시 교체 (시연용 사진)
const SAMPLE_PORTFOLIO = DEMO_PORTFOLIO_IMAGES.map((imageUrl, index) => ({
  id: index + 1,
  imageUrl,
}));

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
  const [reviewSort, setReviewSort] = useState<ReviewSort>('latest');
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
      {/* TODO: 찜하기 API가 정해지면 isFavorite 표시 · 찜하기 기능 */}
      <button type="button" className={styles.like} aria-label="찜하기">
        <img src={heartIcon} alt="" />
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
          <p className={styles.status}>불러오는 중…</p>
        )}
      </main>
    );
  }

  const { expert } = current;
  const { nickname, rating, reviewCount, introduction, reviewSummary, profileImage } = expert;
  // TODO: 포트폴리오 · 리뷰 목록 API 연동 시 교체
  const portfolio = SAMPLE_PORTFOLIO;
  const reviews = SAMPLE_REVIEWS;

  // 날짜 문자열(YYYY.MM.DD)은 그대로 비교해도 순서가 맞음
  const sortedReviews = [...reviews].sort((a, b) => {
    if (reviewSort === 'ratingHigh') return b.rating - a.rating || b.date.localeCompare(a.date);
    if (reviewSort === 'ratingLow') return a.rating - b.rating || b.date.localeCompare(a.date);
    return b.date.localeCompare(a.date);
  });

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

      {tab === 'portfolio' ? (
        <ul className={styles.portfolio} aria-label="포트폴리오">
          {portfolio.map(({ id, imageUrl }) => (
            <li
              key={id}
              className={
                imageUrl ? styles.portfolioItem : `${styles.portfolioItem} ${styles.imageEmpty}`
              }
            >
              {imageUrl && <img src={imageUrl} alt="" />}
            </li>
          ))}
        </ul>
      ) : (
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

          <ul className={styles.reviewList}>
            {sortedReviews.map(({ id, nickname, rating: reviewRating, date, service, content }) => (
              <li key={id} className={styles.review}>
                <img className={styles.reviewUser} src={userIcon} alt="" />
                <div className={styles.reviewBody}>
                  <div className={styles.reviewTop}>
                    <span className={styles.reviewNickname}>{nickname}</span>
                    <time className={styles.reviewDate}>{date}</time>
                  </div>
                  <Stars rating={reviewRating} />
                  <p className={styles.reviewService}>{service}</p>
                  <p className={styles.reviewContent}>{content}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 하단바 바로 위에 고정 */}
      {/* 의뢰 쪽 작가 정보로 바로 의뢰 (같은 작가가 없으면 일반 의뢰) */}
      <div className={styles.actions}>
        <button type="button" className={styles.requestButton} onClick={requestDirectly}>
          바로 의뢰하기
        </button>
      </div>
    </main>
  );
}
