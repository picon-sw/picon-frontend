import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { fetchPortfolioImages, type ExploreSpecialty, type PortfolioImage } from '../api/explore';
import chevronDownIcon from '../assets/icons/explore/chevron-down.svg';
import searchIcon from '../assets/icons/explore/search.svg';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { Spinner } from '../components/Spinner';
import styles from './ExplorePage.module.css';

const TABS: { value: ExploreSpecialty; label: string }[] = [
  { value: 'SHOOTING', label: '촬영' },
  { value: 'EDITING', label: '편집' },
];

// 한 번에 불러오는 이미지 수 (서버 최댓값 100)
const PAGE_SIZE = 20;
// 처음 불러올 때 채워 둘 사진 칸 수 (첫 화면을 채울 만큼)
const SKELETON_COUNT = 6;

type LoadStatus = 'loading' | 'done' | 'error';

interface PortfolioCardProps {
  image: PortfolioImage;
}

function PortfolioCard({ image }: PortfolioCardProps) {
  const { expertId, expertNickname, imageUrl, expertProfileImageUrl } = image;
  // Pre-signed URL이 만료되는 등 사진을 못 불러오면 빈 칸으로 표시
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = !imageFailed;
  // 프로필 사진이 없거나(null) 못 불러오면 빈 동그라미
  const [profileFailed, setProfileFailed] = useState(false);
  const showProfile = expertProfileImageUrl !== null && !profileFailed;

  return (
    <li className={showImage ? styles.card : `${styles.card} ${styles.cardEmpty}`}>
      {showImage && (
        <img
          className={styles.cardImage}
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      )}
      <div className={styles.cardHeader}>
        {/* 프로필 동그라미를 누르면 작가 프로필로 이동 */}
        <Link
          to={`/explore/photographers/${expertId}`}
          className={styles.avatarLink}
          aria-label={`${expertNickname} 프로필 보기`}
        >
          {showProfile ? (
            <img
              className={styles.avatar}
              src={expertProfileImageUrl}
              alt=""
              loading="lazy"
              onError={() => setProfileFailed(true)}
            />
          ) : (
            <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
          )}
        </Link>
        {/* TODO: "작가" 호칭을 붙일지 기획 회의 후 결정 (지금은 닉네임만) */}
        <span className={styles.cardName}>{expertNickname}</span>
      </div>
    </li>
  );
}

// TODO: 해시태그 목록 확정 시 교체 (제품사진 이후는 임시 값)
const TAGS = [
  '추천',
  '증명사진',
  '웨딩',
  '프로필',
  '가족사진',
  '제품사진',
  '졸업사진',
  '취업사진',
  '여권사진',
  '바디프로필',
  '커플사진',
  '우정사진',
  '반려동물',
  '돌사진',
  '만삭사진',
  '스냅',
  '행사사진',
  '화보',
  '야외촬영',
  '보정',
];

export function ExplorePage() {
  const [tab, setTab] = useState<ExploreSpecialty>('SHOOTING');
  // TODO: 태그 필터는 백엔드 미구현이라 화면에서 선택만 됨 (어떤 태그든 같은 최신순 목록)
  const [tag, setTag] = useState(TAGS[0]);
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const [images, setImages] = useState<PortfolioImage[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<LoadStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 탭을 빠르게 바꾸면 이전 탭 응답이 늦게 와도 무시
    let ignore = false;
    fetchPortfolioImages({ specialty: tab, page, size: PAGE_SIZE })
      .then((result) => {
        if (ignore) return;
        setImages((prev) => (page === 0 ? result.content : [...prev, ...result.content]));
        setLast(result.last);
        setStatus('done');
      })
      .catch(() => {
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        // 400(조회 조건 오류) · 500 · 네트워크 오류는 같은 안내 + 다시 시도
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [tab, page, retryCount]);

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

  function changeTab(next: ExploreSpecialty) {
    if (next === tab) return;
    setTab(next);
    setImages([]);
    setPage(0);
    setLast(false);
    setStatus('loading');
  }

  function retry() {
    setStatus('loading');
    setRetryCount((prev) => prev + 1);
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>SEARCH</h1>

      <Link to="/explore/search" className={styles.searchBox}>
        <img src={searchIcon} alt="" />
        <span>작가, 사진 스타일을 검색해 보세요</span>
      </Link>

      <div className={styles.tabs} role="tablist">
        {TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => changeTab(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 접힘: 한 줄 가로 스크롤 / 펼침: 전체 태그 여러 줄. 화살표는 항상 오른쪽 위 고정 */}
      <div
        className={tagsExpanded ? `${styles.tagsRow} ${styles.tagsRowExpanded}` : styles.tagsRow}
      >
        {/* 펼침 상태에서 float으로 첫 줄 오른쪽에 고정되도록 태그보다 먼저 둠 */}
        <button
          type="button"
          className={
            tagsExpanded ? `${styles.tagsToggle} ${styles.tagsToggleOpen}` : styles.tagsToggle
          }
          aria-expanded={tagsExpanded}
          aria-controls="explore-tags"
          aria-label={tagsExpanded ? '해시태그 접기' : '해시태그 더 보기'}
          onClick={() => setTagsExpanded((prev) => !prev)}
        >
          <img src={chevronDownIcon} alt="" />
        </button>
        <div id="explore-tags" className={styles.tags}>
          {TAGS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tag === name}
              className={tag === name ? `${styles.tag} ${styles.tagActive}` : styles.tag}
              onClick={() => setTag(name)}
            >
              #{name}
            </button>
          ))}
        </div>
      </div>

      {images.length > 0 && (
        <ul className={styles.grid}>
          {images.map((image) => (
            <PortfolioCard key={image.imageId} image={image} />
          ))}
        </ul>
      )}

      {/* 처음 불러올 때는 사진 칸 모양, 다음 페이지는 목록 아래 스피너 */}
      {status === 'loading' && images.length === 0 && (
        <SkeletonGroup label="포트폴리오를 불러오는 중" className={styles.grid}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <Skeleton key={index} height={267} radius={15} />
          ))}
        </SkeletonGroup>
      )}
      {status === 'loading' && images.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 목록을 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.status} role="alert">
          <p>
            {images.length > 0 ? '다음 목록을 불러오지 못했어요.' : '목록을 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && images.length === 0 && (
        <p className={styles.status}>아직 등록된 포트폴리오가 없어요.</p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </main>
  );
}
