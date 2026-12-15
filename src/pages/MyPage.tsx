import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { fetchMyPageSummary, MOODS, SERVICE_TYPE_LABEL, type MyPageSummary } from '../api/members';
import chevronRightSmallIcon from '../assets/icons/explore/chevron-right-small.svg';
import chevronRightIcon from '../assets/icons/explore/chevron-right.svg';
import handIcon from '../assets/icons/my/hand.svg';
import settingIcon from '../assets/icons/my/setting.svg';
import aiSparkleIcon from '../assets/icons/profile/ai-sparkle.svg';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import styles from './MyPage.module.css';

const MENU_ITEMS = [
  { to: '/my/activity', label: '나의 활동', icon: handIcon },
  { to: '/my/settings', label: '설정 및 지원', icon: settingIcon },
];

const MOOD_LABEL = new Map(MOODS.map(({ code, label }) => [code, label]));

// 값이 없을 때 표시
const EMPTY_NICKNAME = '이름 없음';
const EMPTY_SERVICE_TYPE = '-';

// TODO: 백엔드에 프로필 수정 API가 생기면 수정 화면(/my/profile/edit)으로 이동
const NOT_READY_MESSAGE = '준비 중인 기능이에요.';
// 프로필 사진을 못 불러와 다시 조회하는 건 1분에 한 번까지
const IMAGE_REFETCH_INTERVAL = 60 * 1000;

interface ProfileAvatarProps {
  imageUrl: string | null;
  // 사진을 못 불러왔을 때 (주소 만료일 수 있어 마이페이지를 다시 받음)
  onError: () => void;
}

// 사진이 없거나 못 불러오면(Pre-signed URL 만료 등) 회색 빈 칸
function ProfileAvatar({ imageUrl, onError }: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);
  return imageUrl && !failed ? (
    <img
      className={styles.avatar}
      src={imageUrl}
      alt=""
      onError={() => {
        setFailed(true);
        onError();
      }}
    />
  ) : (
    <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
  );
}

interface MySummaryProps {
  summary: MyPageSummary;
  onNotReady: () => void;
  onImageError: () => void;
}

// 프로필 · 내 취향 · 활동 개수
function MySummary({ summary, onNotReady, onImageError }: MySummaryProps) {
  const { nickname, profileImage, introduction, serviceType, moods } = summary;
  const moodLabels = moods.flatMap((mood) => MOOD_LABEL.get(mood) ?? []);
  const stats = [
    { label: '내 의뢰', count: summary.requestCount },
    { label: '작성한 리뷰', count: summary.reviewCount },
    { label: '찜한 전문가', count: summary.favoriteCount },
  ];

  return (
    <>
      <section className={styles.profile}>
        {/* 사진 URL이 바뀌면(재조회) 실패 표시를 처음부터 다시 */}
        <ProfileAvatar key={profileImage} imageUrl={profileImage} onError={onImageError} />
        <div className={styles.info}>
          <p className={styles.nickname}>{nickname?.trim() || EMPTY_NICKNAME}</p>
          {introduction?.trim() && <p className={styles.introduction}>{introduction}</p>}
          <button type="button" className={styles.editProfile} onClick={onNotReady}>
            프로필 정보 수정
            <img src={chevronRightSmallIcon} alt="" />
          </button>
        </div>
      </section>

      <section className={styles.taste} aria-labelledby="taste-title">
        <div className={styles.tasteHeader}>
          <h2 id="taste-title" className={styles.tasteTitle}>
            <img src={aiSparkleIcon} alt="" />내 취향 설정
          </h2>
          <Link to="/my/taste/edit" className={styles.tasteEdit}>
            수정
          </Link>
        </div>
        <p className={styles.interest}>
          관심 분야
          <span className={styles.interestDivider} aria-hidden="true">
            |
          </span>
          <strong>{serviceType ? SERVICE_TYPE_LABEL[serviceType] : EMPTY_SERVICE_TYPE}</strong>
        </p>
        {moodLabels.length > 0 ? (
          <ul className={styles.hashtags}>
            {moodLabels.map((label) => (
              <li key={label} className={styles.hashtag}>
                #{label}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.tasteEmpty}>아직 선택한 취향이 없어요</p>
        )}
      </section>

      <dl className={styles.stats}>
        {stats.map(({ label, count }) => (
          <div key={label} className={styles.stat}>
            <dt className={styles.statLabel}>{label}</dt>
            <dd className={styles.statCount}>{count}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

// 불러오는 동안 프로필 · 취향 · 숫자 자리
function MySummarySkeleton() {
  return (
    <SkeletonGroup label="내 정보를 불러오는 중">
      <div className={styles.profile}>
        <Skeleton width={93} height={93} radius={30} />
        <div className={styles.info}>
          <Skeleton width={96} height={26} />
          <Skeleton width="80%" height={14} className={styles.skeletonLine} />
        </div>
      </div>
      <Skeleton height={124} radius={15} className={styles.skeletonTaste} />
      <Skeleton height={68} radius={15} className={styles.skeletonStats} />
    </SkeletonGroup>
  );
}

export function MyPage() {
  // 들어올 때마다 다시 조회 (의뢰 · 리뷰 · 찜이 바뀐 뒤 돌아와도 최신 숫자)
  // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
  const summaryQuery = useQuery({
    queryKey: ['members', 'me'],
    queryFn: fetchMyPageSummary,
  });

  // 사진 주소(10분 유효)가 만료됐을 수 있어 다시 조회. 계속 반복되지 않게 1분에 한 번까지
  const lastImageRefetch = useRef(0);
  const refetchForImage = () => {
    const now = Date.now();
    if (now - lastImageRefetch.current < IMAGE_REFETCH_INTERVAL) return;
    lastImageRefetch.current = now;
    void summaryQuery.refetch();
  };

  // 안내 문구는 2초 뒤 사라짐
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  const renderSummary = () => {
    // 다시 조회하다 실패해도 이미 받은 값이 있으면 그대로 보여줌
    if (summaryQuery.data) {
      return (
        <MySummary
          summary={summaryQuery.data}
          onNotReady={() => setToast(NOT_READY_MESSAGE)}
          onImageError={refetchForImage}
        />
      );
    }
    if (summaryQuery.isError) {
      return (
        <div className={styles.status} role="alert">
          <p>내 정보를 불러오지 못했어요.</p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => summaryQuery.refetch()}
          >
            다시 시도
          </button>
        </div>
      );
    }
    return <MySummarySkeleton />;
  };

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>MY PAGE</h1>

      {renderSummary()}

      <nav className={styles.menu} aria-label="마이페이지 메뉴">
        {MENU_ITEMS.map(({ to, label, icon }) => (
          <Link key={to} to={to} className={styles.menuItem}>
            <span className={styles.menuLabel}>
              <span className={styles.menuIcon}>
                <img src={icon} alt="" />
              </span>
              {label}
            </span>
            <img src={chevronRightIcon} alt="" />
          </Link>
        ))}
      </nav>

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}
    </main>
  );
}
