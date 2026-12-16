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
// 카드마다 작품 · 프로필 사진 2장이라, 한꺼번에 몰리지 않게 10개씩
const PAGE_SIZE = 10;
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
  // 사진이 오기 전에는 회색 칸 + 회색 이름 (흰 이름이 안 보여서)
  const [imageLoaded, setImageLoaded] = useState(false);
  // 프로필 사진이 없거나(null) 못 불러오면 빈 동그라미
  const [profileFailed, setProfileFailed] = useState(false);
  const showProfile = expertProfileImageUrl !== null && !profileFailed;

  return (
    <li
      className={
        !showImage
          ? `${styles.card} ${styles.cardEmpty}`
          : imageLoaded
            ? styles.card
            : `${styles.card} ${styles.cardLoading}`
      }
    >
      {showImage && (
        <img
          className={styles.cardImage}
          src={imageUrl}
          alt=""
          loading="lazy"
          onLoad={() => setImageLoaded(true)}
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

interface ExploreTag {
  label: string;
  // 사진 스타일 ID (GET /photo-styles). 추천은 없음 = 전체 최신순
  photoStyleId?: number;
}

// 해시태그 → 사진 스타일 ID (백엔드 12/14 답변서 대응표, A안)
// 빠진 해시태그: 제품사진 · 행사사진(중분류는 하위 소분류를 포함하지 않음), 반려동물(대분류 미지원),
// 취업사진 · 여권사진(증명사진과 같은 결과), 스냅 · 야외촬영(대응 분류 없음), 보정(편집 탭과 중복)
const TAGS: ExploreTag[] = [
  { label: '추천' },
  { label: '증명사진', photoStyleId: 1102 },
  { label: '웨딩', photoStyleId: 1304 },
  { label: '프로필', photoStyleId: 1101 },
  { label: '가족사진', photoStyleId: 1303 },
  { label: '졸업사진', photoStyleId: 1201 },
  { label: '바디프로필', photoStyleId: 1104 },
  { label: '커플사진', photoStyleId: 1301 },
  { label: '우정사진', photoStyleId: 1302 },
  { label: '돌사진', photoStyleId: 1204 },
  { label: '만삭사진', photoStyleId: 1205 },
  { label: '화보', photoStyleId: 1103 },
];

export function ExplorePage() {
  const [tab, setTab] = useState<ExploreSpecialty>('SHOOTING');
  // 탭을 바꿔도 고른 해시태그는 유지 (촬영 · 편집 모두 사진 스타일로 걸러짐)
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
    // 탭 · 해시태그를 빠르게 바꾸면 이전 응답이 늦게 와도 무시
    let ignore = false;
    fetchPortfolioImages({
      specialty: tab,
      page,
      size: PAGE_SIZE,
      photoStyleId: tag.photoStyleId,
    })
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
  }, [tab, tag, page, retryCount]);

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

  // 조건이 바뀌면 목록을 비우고 첫 페이지부터
  function resetList() {
    setImages([]);
    setPage(0);
    setLast(false);
    setStatus('loading');
  }

  function changeTab(next: ExploreSpecialty) {
    if (next === tab) return;
    setTab(next);
    resetList();
  }

  function changeTag(next: ExploreTag) {
    if (next === tag) return;
    setTag(next);
    resetList();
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
          {TAGS.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={tag === item}
              className={tag === item ? `${styles.tag} ${styles.tagActive}` : styles.tag}
              onClick={() => changeTag(item)}
            >
              #{item.label}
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
        <p className={styles.status}>
          {tag.photoStyleId
            ? `#${tag.label} 포트폴리오가 아직 없어요.`
            : '아직 등록된 포트폴리오가 없어요.'}
        </p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </main>
  );
}
