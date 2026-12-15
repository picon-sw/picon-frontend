import { useEffect, useRef, useState } from 'react';
import {
  fetchMyReviews,
  formatReviewDate,
  normalizeReviewTags,
  REVIEW_SERVICE_LABEL,
  reviewExpertName,
  type MyReview,
} from '../api/myReviews';
import starOffIcon from '../assets/icons/request/star-off.svg';
import starOnIcon from '../assets/icons/request/star-on.svg';
import { PageHeader } from '../components/PageHeader';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { Spinner } from '../components/Spinner';
import styles from './MyReviewsPage.module.css';

// 한 번에 받는 리뷰 수
const PAGE_SIZE = 10;

interface StarsProps {
  rating: number;
}

// 별 5개 중 별점만큼 파랑 + 숫자 (정수 그대로)
function Stars({ rating }: StarsProps) {
  return (
    <p className={styles.stars} aria-label={`별점 ${rating}점`}>
      {Array.from({ length: 5 }, (_, index) => (
        <img key={index} src={index < rating ? starOnIcon : starOffIcon} alt="" />
      ))}
      <span aria-hidden="true">{rating}</span>
    </p>
  );
}

interface AvatarProps {
  imageUrl: string | null;
}

// 전문가 프로필 사진. 없거나 못 불러오면 기본 동그라미
function Avatar({ imageUrl }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) return <span className={styles.avatar} aria-hidden="true" />;
  return <img className={styles.avatar} src={imageUrl} alt="" onError={() => setFailed(true)} />;
}

interface ReviewCardProps {
  review: MyReview;
}

function ReviewCard({ review }: ReviewCardProps) {
  const { profileImage, serviceType, createdAt, rating, reviewContent, reviewTags } = review;
  const date = formatReviewDate(createdAt);
  const tags = normalizeReviewTags(reviewTags);
  const content = reviewContent?.trim();

  return (
    <li className={styles.card}>
      <div className={styles.cardTop}>
        {/* 주소가 바뀌면(재조회) 실패 표시를 처음부터 다시 */}
        <Avatar key={profileImage ?? ''} imageUrl={profileImage} />
        <div className={styles.expert}>
          <p className={styles.expertName}>{reviewExpertName(review)}</p>
          <p className={styles.service}>
            {REVIEW_SERVICE_LABEL[serviceType] ?? ''}
            {date && ` · ${date}`}
          </p>
        </div>
      </div>
      <Stars rating={rating} />
      {content && <p className={styles.content}>{content}</p>}
      {tags.length > 0 && (
        <ul className={styles.tags}>
          {tags.map((tag, index) => (
            <li key={`${tag}-${index}`}>#{tag}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

// 처음 불러올 때: 리뷰 카드 2개 자리
function ReviewsSkeleton() {
  return (
    <SkeletonGroup label="작성한 리뷰를 불러오는 중" className={styles.list}>
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className={styles.card}>
          <div className={styles.cardTop}>
            <Skeleton width={36} height={36} radius={18} />
            <div className={styles.expert}>
              <Skeleton width="40%" height={15} />
            </div>
          </div>
          <Skeleton width="30%" height={13} />
          <Skeleton height={40} />
        </div>
      ))}
    </SkeletonGroup>
  );
}

type ListStatus = 'loading' | 'done' | 'error';

// 작성한 리뷰 (나의 활동 → 작성한 리뷰). 최신순 10개씩, 목록 끝이 보이면 다음 페이지
export function MyReviewsPage() {
  const [reviews, setReviews] = useState<MyReview[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<ListStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ignore = false;
    fetchMyReviews(page, PAGE_SIZE)
      .then((result) => {
        if (ignore) return;
        // 페이지 사이에 새 리뷰가 생기면 같은 리뷰가 다시 올 수 있어 reviewId로 중복 제거
        setReviews((prev) => {
          if (page === 0) return result.content;
          const seen = new Set(prev.map(({ reviewId }) => reviewId));
          return [...prev, ...result.content.filter(({ reviewId }) => !seen.has(reviewId))];
        });
        setTotal(result.totalElements);
        setLast(result.last || result.content.length === 0);
        setStatus('done');
      })
      .catch(() => {
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [page, retryCount]);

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
    <main className={styles.page}>
      <PageHeader title="작성한 리뷰" backTo="/my/activity" />

      {/* 개수는 서버의 전체 개수 (받기 전 · 첫 페이지 실패 시에는 숨김) */}
      <div className={styles.summary}>
        <p className={styles.count}>
          {total !== null && (
            <>
              총 <strong>{total}</strong>개의 리뷰
            </>
          )}
        </p>
        <span className={styles.sort}>최신순</span>
      </div>

      {reviews.length > 0 && (
        <ul className={styles.list}>
          {reviews.map((review) => (
            <ReviewCard key={review.reviewId} review={review} />
          ))}
        </ul>
      )}

      {status === 'loading' && reviews.length === 0 && <ReviewsSkeleton />}
      {status === 'loading' && reviews.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 리뷰를 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.empty} role="alert">
          <p>
            {reviews.length > 0
              ? '다음 리뷰를 불러오지 못했어요.'
              : '작성한 리뷰를 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && reviews.length === 0 && (
        <p className={styles.empty}>작성한 리뷰가 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지 요청 */}
      <div ref={moreTriggerRef} aria-hidden="true" />
    </main>
  );
}
