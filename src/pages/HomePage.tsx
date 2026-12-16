import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  fetchRecommendedExperts,
  RECOMMENDED_EXPERTS_QUERY_KEY,
  SPECIALTY_LABEL,
  type ExpertSummary,
} from '../api/explore';
import starsIcon from '../assets/icons/home/stars.svg';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { DEMO_CONTEST_IMAGE, DEMO_HOME_BANNER_IMAGES } from '../constants/demoImages';
import styles from './HomePage.module.css';

// TODO: API 연동 시 실제 데이터로 교체
// imageUrl이 없으면 기본 배경색으로 표시
const banners: { label: string; title: string; link: string; imageUrl?: string }[] = [
  {
    label: 'NEW PHOTOGRAPHER',
    title: '새로운 시선으로 담아낼\n당신만의 특별한 순간',
    link: '/explore',
    // TODO: 시연용 사진 (API 연동 시 삭제)
    imageUrl: DEMO_HOME_BANNER_IMAGES.newPhotographer,
  },
  {
    label: 'CONTEST WINNER',
    title: '수상으로 증명된 감각,\n당신의 순간을 작품으로',
    link: '/explore',
    // TODO: 시연용 사진 (API 연동 시 삭제)
    imageUrl: DEMO_HOME_BANNER_IMAGES.contestWinner,
  },
];

// 취향 맞춤 전문가 수 (Figma 카드 3개)
const RECOMMEND_SIZE = 3;
// 사진 주소(10분 유효)가 만료돼 깨지면 추천을 다시 받음. 계속 반복되지 않게 1분에 한 번까지
const IMAGE_REFETCH_INTERVAL = 60 * 1000;

// 403 ONBOARDING_REQUIRED: 온보딩 · 개인정보 동의 전이라 추천 대상이 아님 (다시 요청해도 같음)
function isOnboardingRequired(error: unknown) {
  return isAxiosError(error) && error.response?.status === 403;
}

// 카드의 분야: 등록한 사진 스타일 앞의 2개 → 없으면 촬영 · 편집
function expertCategory({ photoStyles, specialties }: ExpertSummary) {
  const styleNames = (photoStyles ?? []).slice(0, 2).map((style) => style.name);
  if (styleNames.length > 0) return styleNames.join(' · ');
  return specialties.map((specialty) => SPECIALTY_LABEL[specialty.name]).join(' · ');
}

interface RecommendCardProps {
  expert: ExpertSummary;
  onImageError: () => void;
}

function RecommendCard({ expert, onImageError }: RecommendCardProps) {
  const { expertId, nickname, representativeImage, rating, reviewCount } = expert;
  // 사진이 없거나 못 불러오면 기본 배경색
  const [imageFailed, setImageFailed] = useState(false);
  const category = expertCategory(expert);

  return (
    <Link to={`/explore/photographers/${expertId}`} className={styles.photographerCard}>
      <div className={styles.photographerImage}>
        {representativeImage && !imageFailed && (
          <img
            src={representativeImage}
            alt=""
            onError={() => {
              setImageFailed(true);
              onImageError();
            }}
          />
        )}
      </div>

      <strong>{nickname}</strong>

      {category && <span className={styles.photographerCategory}>{category}</span>}

      {/* 리뷰가 없으면 평점 0 대신 새 전문가 */}
      {reviewCount > 0 ? (
        <span className={styles.rating} aria-label={`평점 ${rating.toFixed(1)}`}>
          <span aria-hidden="true">★</span>
          {rating.toFixed(1)}
        </span>
      ) : (
        <span className={styles.newExpert}>새 전문가</span>
      )}
    </Link>
  );
}

function RecommendList() {
  const query = useQuery({
    queryKey: [...RECOMMENDED_EXPERTS_QUERY_KEY, RECOMMEND_SIZE],
    queryFn: () => fetchRecommendedExperts(RECOMMEND_SIZE),
    // 403은 다시 요청해도 같아서 바로 안내
    retry: (failureCount, error) => !isOnboardingRequired(error) && failureCount < 3,
  });

  const lastImageRefetch = useRef(0);
  const refetchForImage = () => {
    const now = Date.now();
    if (now - lastImageRefetch.current < IMAGE_REFETCH_INTERVAL) return;
    lastImageRefetch.current = now;
    void query.refetch();
  };

  if (query.isPending) {
    return (
      <SkeletonGroup label="추천 전문가를 불러오는 중" className={styles.photographerList}>
        {Array.from({ length: RECOMMEND_SIZE }, (_, index) => (
          <div key={index} className={styles.photographerCard}>
            <Skeleton className={styles.photographerImage} />
            <Skeleton width="70%" height={14} radius={4} />
            <Skeleton width="50%" height={11} radius={4} className={styles.skeletonLine} />
          </div>
        ))}
      </SkeletonGroup>
    );
  }

  // 추천 결과가 없거나(빈 배열) 온보딩 전(403)이면 안내 문구
  if (
    (query.isError && isOnboardingRequired(query.error)) ||
    (query.isSuccess && query.data.length === 0)
  ) {
    return <p className={styles.recommendStatus}>아직 추천할 전문가가 없어요.</p>;
  }

  if (query.isError) {
    return (
      <div className={styles.recommendStatus} role="alert">
        <p>추천을 불러오지 못했어요.</p>
        <button type="button" className={styles.retryButton} onClick={() => void query.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className={styles.photographerList}>
      {query.data.map((expert) => (
        <RecommendCard
          key={`${expert.expertId}-${expert.representativeImage ?? ''}`}
          expert={expert}
          onImageError={refetchForImage}
        />
      ))}
    </div>
  );
}

export function HomePage() {
  const [bannerIndex, setBannerIndex] = useState(0);
  const banner = banners[bannerIndex];

  return (
    <main className={styles.home}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <p className={styles.slogan}>나만의 순간을 더 특별하게</p>
          <h1 className={styles.logo}>
            PIC:<span>ON</span>
          </h1>
        </div>

        <button className={styles.notification} type="button" aria-label="알림" disabled>
          <svg
            width="29"
            height="29"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
        </button>
      </header>

      <section className={styles.hero} aria-label="추천 작가 배너">
        <div className={styles.heroImage}>
          {banner.imageUrl && (
            <>
              <img className={styles.heroPhoto} src={banner.imageUrl} alt="" />
              <span className={styles.heroDim} aria-hidden="true" />
            </>
          )}
          <div className={styles.heroContent}>
            <span className={styles.heroLabel}>{banner.label}</span>

            <h2 className={styles.heroTitle}>{banner.title}</h2>

            <Link to={banner.link} className={styles.heroButton}>
              작가 둘러보기
              <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>

        <div className={styles.heroDots}>
          {banners.map((item, index) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setBannerIndex(index)}
              className={
                bannerIndex === index ? `${styles.heroDot} ${styles.heroDotActive}` : styles.heroDot
              }
              aria-label={`${index + 1}번 배너 보기`}
              aria-pressed={bannerIndex === index}
            />
          ))}
        </div>
      </section>

      <section className={styles.contestSection}>
        <h2 className={styles.sectionTitle}>이달의 콘테스트</h2>

        <div className={styles.contestCard}>
          <div className={styles.contestImage}>
            {/* TODO: 시연용 사진 (API 연동 시 콘테스트 대표 이미지 URL로 교체) */}
            <img src={DEMO_CONTEST_IMAGE} alt="" />
          </div>

          <div className={styles.contestContent}>
            <span className={styles.dday}>투표 D-8</span>

            <h3>가을의 미학</h3>

            <p>
              가장 마음에 드는 한 장에
              <br />
              당신의 표를 보내주세요.
            </p>

            <Link to="/contests" className={styles.contestButton}>
              투표하러 가기
              <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.requestSection}>
        <div className={styles.requestIcon}>
          <img src={starsIcon} alt="" />
        </div>

        <div className={styles.requestContent}>
          <span className={styles.requestLabel}>MULTI REQUEST</span>

          <h2>
            내 요청에 꼭 맞는
            <br />
            전문가 제안 3개 받기
          </h2>

          <p>한 번의 요청으로 편하게 비교해 보세요</p>
        </div>

        <Link to="/requests" className={styles.requestButton}>
          의뢰하러 가기
          <span aria-hidden="true">›</span>
        </Link>
      </section>

      <section className={styles.recommendSection}>
        <div className={styles.recommendHeader}>
          <h2 className={styles.sectionTitle}>취향 맞춤 전문가</h2>

          <Link to="/explore" className={styles.more}>
            더보기
          </Link>
        </div>

        <RecommendList />
      </section>
    </main>
  );
}
