import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { fetchMyContestVotePage, MY_CONTEST_VOTES_QUERY_KEY } from '../api/contests';
import { fetchMyFavorites } from '../api/favorites';
import { fetchMyRequests, MY_REQUEST_STATUS_LABEL } from '../api/myRequests';
import { fetchMyReviews, REVIEW_SERVICE_LABEL, reviewExpertName } from '../api/myReviews';
import chevronRightIcon from '../assets/icons/explore/chevron-right.svg';
import { PageHeader } from '../components/PageHeader';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import styles from './MyActivityPage.module.css';

// 섹션마다 미리 보여줄 개수
const PREVIEW_COUNT = 3;

interface ImageItem {
  id: number;
  // 백엔드에서 받은 이미지 URL (Pre-signed URL은 저장하지 않음). 없으면 빈 칸
  imageUrl: string | null;
}

// 사진이 없는 섹션의 글자 칸 (위: 종류, 가운데: 제목, 아래: 파란 글씨)
interface TextItem {
  id: number;
  kindLabel: string;
  title: string;
  statusLabel: string;
}

// 내 의뢰: 진행 중 → 완료 순으로 앞에서 3개
// 의뢰 목록 API에 사진이 없어 사진 대신 제목 · 상태를 보여줌
// TODO: 의뢰 대표 사진이 생기면 사진 칸으로 교체 검토
async function fetchRequestPreview(): Promise<TextItem[]> {
  const { ongoing, completed } = await fetchMyRequests();
  return [...ongoing, ...completed].slice(0, PREVIEW_COUNT).map((request) => ({
    id: request.id,
    kindLabel: request.kind === 'edit' ? '편집' : '촬영',
    title: request.title,
    statusLabel: MY_REQUEST_STATUS_LABEL[request.status],
  }));
}

// 작성한 리뷰: 최근 3개 (리뷰에 사진이 없어 의뢰처럼 글자 칸)
async function fetchReviewPreview(): Promise<TextItem[]> {
  const { content } = await fetchMyReviews(0, PREVIEW_COUNT);
  return content.map((review) => ({
    id: review.reviewId,
    kindLabel: `${REVIEW_SERVICE_LABEL[review.serviceType] ?? ''} · ★${review.rating}`,
    title: review.reviewContent?.trim() ?? '',
    statusLabel: reviewExpertName(review),
  }));
}

// 찜한 전문가: 최근 찜한 순 3명의 대표 사진
async function fetchLikedPreview(): Promise<ImageItem[]> {
  const { content } = await fetchMyFavorites({ page: 0, size: PREVIEW_COUNT });
  return content.map((expert) => ({
    id: expert.expertId,
    imageUrl: expert.representativeImage,
  }));
}

// 콘테스트 투표 내역: 최근 투표한 작품 3개의 사진
async function fetchVotePreview(): Promise<ImageItem[]> {
  const { content } = await fetchMyContestVotePage(0, PREVIEW_COUNT);
  return content.map((vote) => ({ id: vote.entryId, imageUrl: vote.imageUrl }));
}

interface SectionHeaderProps {
  title: string;
  // 전체 목록 화면 주소. 없으면(준비 중) 화살표 없이 제목만
  to?: string;
}

// 섹션 제목 + 오른쪽 화살표 (누르면 전체 목록)
function SectionHeader({ title, to }: SectionHeaderProps) {
  if (!to) {
    return (
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>{title}</h2>
      </div>
    );
  }
  return (
    <Link to={to} className={styles.sectionHeader} aria-label={`${title} 전체 보기`}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <img src={chevronRightIcon} alt="" />
    </Link>
  );
}

interface PreviewImageProps {
  imageUrl: string | null;
}

// 사진이 없거나 못 불러오면(URL 만료 등) 회색 빈 칸
function PreviewImage({ imageUrl }: PreviewImageProps) {
  const [failed, setFailed] = useState(false);
  const empty = !imageUrl || failed;
  return (
    <li className={empty ? `${styles.image} ${styles.imageEmpty}` : styles.image}>
      {!empty && <img src={imageUrl} alt="" onError={() => setFailed(true)} />}
    </li>
  );
}

interface PreviewProps<T> {
  queryKey: readonly string[];
  queryFn: () => Promise<T[]>;
  // 스크린 리더 안내에 쓰는 섹션 이름
  label: string;
  emptyMessage: string;
  renderItems: (items: T[]) => ReactNode;
}

// 섹션 미리보기 3칸 (불러오는 중 · 없음 · 실패 처리 포함)
function Preview<T>({ queryKey, queryFn, label, emptyMessage, renderItems }: PreviewProps<T>) {
  const query = useQuery({ queryKey, queryFn });

  // 다시 조회하다 실패해도 이미 받은 값이 있으면 그대로 보여줌
  if (query.data) {
    if (query.data.length === 0) return <p className={styles.message}>{emptyMessage}</p>;
    return renderItems(query.data);
  }
  if (query.isError) {
    return (
      <div className={styles.message} role="alert">
        <p>불러오지 못했어요.</p>
        <button type="button" className={styles.retryButton} onClick={() => query.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }
  return (
    <SkeletonGroup label={`${label} 불러오는 중`} className={styles.thumbnails}>
      {Array.from({ length: PREVIEW_COUNT }, (_, index) => (
        <Skeleton key={index} radius={12} className={styles.skeletonImage} />
      ))}
    </SkeletonGroup>
  );
}

function renderTextTiles(items: TextItem[]) {
  return (
    <ul className={styles.thumbnails}>
      {items.map(({ id, kindLabel, title, statusLabel }) => (
        <li key={id} className={styles.requestTile}>
          <span className={styles.requestKind}>{kindLabel}</span>
          <p className={styles.requestTitle}>{title}</p>
          <span className={styles.requestStatus}>{statusLabel}</span>
        </li>
      ))}
    </ul>
  );
}

function renderImages(items: ImageItem[]) {
  return (
    <ul className={styles.thumbnails}>
      {items.map(({ id, imageUrl }) => (
        // URL이 바뀌면(재조회) 실패 표시를 처음부터 다시
        <PreviewImage key={`${id}-${imageUrl}`} imageUrl={imageUrl} />
      ))}
    </ul>
  );
}

export function MyActivityPage() {
  return (
    <main className={styles.page}>
      <PageHeader title="나의 활동" backTo="/my" />

      <section className={styles.section}>
        <SectionHeader title="내 의뢰 내역" to="/my/activity/requests" />
        <Preview
          queryKey={['members', 'me', 'requests', 'preview']}
          queryFn={fetchRequestPreview}
          label="내 의뢰 내역"
          emptyMessage="의뢰 내역이 없어요."
          renderItems={renderTextTiles}
        />
      </section>

      <section className={styles.section}>
        <SectionHeader title="작성한 리뷰" to="/my/activity/reviews" />
        <Preview
          queryKey={['members', 'me', 'reviews', 'preview']}
          queryFn={fetchReviewPreview}
          label="작성한 리뷰"
          emptyMessage="작성한 리뷰가 없어요."
          renderItems={renderTextTiles}
        />
      </section>

      <section className={styles.section}>
        <SectionHeader title="찜한 전문가" to="/my/activity/liked" />
        <Preview
          queryKey={['members', 'me', 'favorites', 'preview']}
          queryFn={fetchLikedPreview}
          label="찜한 전문가"
          emptyMessage="찜한 전문가가 없어요."
          renderItems={renderImages}
        />
      </section>

      <section className={styles.section}>
        <SectionHeader title="콘테스트 투표 내역" to="/my/activity/votes" />
        <Preview
          queryKey={[...MY_CONTEST_VOTES_QUERY_KEY, 'preview']}
          queryFn={fetchVotePreview}
          label="콘테스트 투표 내역"
          emptyMessage="투표한 작품이 없어요."
          renderItems={renderImages}
        />
      </section>
    </main>
  );
}
