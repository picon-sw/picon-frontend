import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  fetchMyRequestPage,
  formatMyRequestMeta,
  getMyRequestDetailPath,
  MY_REQUEST_STATUS_LABEL,
  type MyRequest,
  type MyRequestTab,
} from '../api/myRequests';
import calendarIcon from '../assets/icons/request/calendar.svg';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { Spinner } from '../components/Spinner';
import { DEMO_REQUEST_BANNER_IMAGE } from '../constants/demoImages';
import styles from './RequestPage.module.css';

const TABS: { value: MyRequestTab; label: string }[] = [
  { value: 'ongoing', label: '진행 중' },
  { value: 'completed', label: '완료' },
];

type ListStatus = 'loading' | 'done' | 'error';

interface AvatarProps {
  imageUrl?: string;
}

function Avatar({ imageUrl }: AvatarProps) {
  return imageUrl ? (
    <img className={styles.avatar} src={imageUrl} alt="" />
  ) : (
    <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
  );
}

interface RequestCardProps {
  request: MyRequest;
  tab: MyRequestTab;
  highlighted: boolean;
  onOpen: (path: string) => void;
}

function RequestCard({ request, tab, highlighted, onOpen }: RequestCardProps) {
  const { status, title, scheduleLabel, photographers, headline, message } = request;
  const path = getMyRequestDetailPath(request);
  const classNames = [
    styles.card,
    tab === 'completed' && styles.cardCompleted,
    highlighted && styles.cardHighlighted,
    status === 'closed' && styles.cardClosed,
    path && styles.cardClickable,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <div className={styles.cardTop}>
        <span className={`${styles.badge} ${styles[`badge_${status}`] ?? ''}`}>
          {MY_REQUEST_STATUS_LABEL[status]}
        </span>
        <span className={styles.scheduleLabel}>{scheduleLabel}</span>
      </div>

      <p className={styles.cardTitle}>{title}</p>

      <p className={styles.cardMeta}>
        {tab === 'ongoing' && <img src={calendarIcon} alt="" />}
        {formatMyRequestMeta(request)}
      </p>

      <hr className={styles.divider} />

      {status === 'proposal' ? (
        <div className={styles.cardFooter}>
          <div className={styles.avatarStack}>
            {photographers.map(({ id, profileImageUrl }) => (
              <Avatar key={id} imageUrl={profileImageUrl} />
            ))}
          </div>
          <span className={styles.proposalMessage}>{message}</span>
        </div>
      ) : (
        <div className={styles.cardFooter}>
          {photographers[0] && <Avatar imageUrl={photographers[0].profileImageUrl} />}
          <div className={styles.photographerInfo}>
            <span className={styles.photographerName}>{headline ?? photographers[0]?.name}</span>
            <span>{message}</span>
          </div>
        </div>
      )}
    </>
  );

  return (
    <li>
      {path ? (
        <button type="button" className={classNames} onClick={() => onOpen(path)}>
          {content}
        </button>
      ) : (
        <div className={classNames}>{content}</div>
      )}
    </li>
  );
}

// 의뢰 목록을 받기 전: 의뢰 카드와 같은 크기의 자리
function RequestCardSkeleton() {
  return (
    <div className={styles.card}>
      <Skeleton width={56} height={22} radius={11} />
      <Skeleton width="60%" height={18} />
      <Skeleton width="45%" height={13} />
      <div className={styles.cardFooter}>
        <Skeleton width={28} height={28} radius="50%" />
        <Skeleton width="50%" height={13} />
      </div>
    </div>
  );
}

interface RequestListProps {
  tab: MyRequestTab;
  onCounts: (counts: Record<MyRequestTab, number>) => void;
  onOpen: (path: string) => void;
}

// 탭 하나의 의뢰 목록. 10개씩 받고 목록 끝이 보이면 다음 페이지 (탭을 바꾸면 처음부터)
function RequestList({ tab, onCounts, onOpen }: RequestListProps) {
  const [requests, setRequests] = useState<MyRequest[]>([]);
  // 불러올 페이지 (0부터). 바뀌면 그 페이지를 요청
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [status, setStatus] = useState<ListStatus>('loading');
  // 다시 시도할 때 같은 페이지를 한 번 더 요청하기 위한 값
  const [retryCount, setRetryCount] = useState(0);
  const moreTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ignore = false;
    fetchMyRequestPage(tab, page)
      .then((result) => {
        if (ignore) return;
        // 페이지 사이에 새 의뢰가 생기면 앞 페이지 의뢰가 다시 올 수 있어 의뢰 ID로 중복 제거
        setRequests((prev) => {
          if (page === 0) return result.requests;
          const ids = new Set(prev.map(({ id }) => id));
          return [...prev, ...result.requests.filter(({ id }) => !ids.has(id))];
        });
        setLast(result.last);
        setStatus('done');
        onCounts(result.counts);
      })
      .catch(() => {
        // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [tab, page, retryCount, onCounts]);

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

  // 완료 탭: 완료된 의뢰 중 가장 최근 것을 강조
  const latestCompleted = requests.find(({ status }) => status === 'completed');

  return (
    <>
      {status === 'loading' && requests.length === 0 && (
        <SkeletonGroup label="의뢰 목록을 불러오는 중" className={styles.list}>
          {Array.from({ length: 2 }, (_, index) => (
            <RequestCardSkeleton key={index} />
          ))}
        </SkeletonGroup>
      )}

      {requests.length > 0 && (
        <ul className={styles.list}>
          {requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              tab={tab}
              // 진행 중: 제안이 도착한 의뢰 / 완료: 가장 최근 완료 의뢰
              highlighted={
                tab === 'ongoing' ? request.status === 'proposal' : request === latestCompleted
              }
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}

      {status === 'loading' && requests.length > 0 && (
        <div className={styles.loadingMore}>
          <Spinner size={24} label="다음 목록을 불러오는 중" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.loadError} role="alert">
          <p>
            {requests.length > 0
              ? '다음 목록을 불러오지 못했어요.'
              : '의뢰 목록을 불러오지 못했어요.'}
          </p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && requests.length === 0 && (
        <p className={styles.loadError}>
          {tab === 'ongoing' ? '진행 중인 의뢰가 없어요.' : '완료된 의뢰가 없어요.'}
        </p>
      )}

      {/* 화면에 보이면 다음 페이지를 불러오는 표시 지점 */}
      {status === 'done' && !last && <div ref={moreTriggerRef} className={styles.moreTrigger} />}
    </>
  );
}

export function RequestPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<MyRequestTab>('ongoing');
  // 진행 중 · 완료 탭 숫자. 어느 탭 응답이든 둘 다 옴 (첫 응답 전에는 null)
  const [counts, setCounts] = useState<Record<MyRequestTab, number> | null>(null);

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>REQUEST</h1>
      <p className={styles.subtitle}>내게 맞는 방식으로 전문가를 만나보세요.</p>

      <section className={styles.banner}>
        {/* TODO: 시연용 사진 (실제 배너 이미지 정해지면 교체) */}
        <img className={styles.bannerImage} src={DEMO_REQUEST_BANNER_IMAGE} alt="" />
        <p className={styles.bannerText}>
          나만의 순간,
          <br />꼭 맞는 작가에게 맡겨 보세요
        </p>
        <button
          type="button"
          className={styles.bannerButton}
          onClick={() => navigate('/requests/new')}
        >
          의뢰 시작하기 <span aria-hidden="true">›</span>
        </button>
      </section>

      <h2 className={styles.sectionTitle}>나의 의뢰</h2>

      <div className={styles.tabs} role="tablist">
        {TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => setTab(value)}
          >
            {/* 불러오는 동안은 0건으로 보이지 않게 숫자를 숨김 */}
            {counts ? `${label} ${counts[value]}` : label}
          </button>
        ))}
      </div>

      <RequestList key={tab} tab={tab} onCounts={setCounts} onOpen={(path) => navigate(path)} />
    </main>
  );
}
