import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import backIcon from '../assets/icons/request/arrow-left.svg';
import checkIcon from '../assets/icons/request/check.svg';
import clockIcon from '../assets/icons/request/clock-large.svg';
import { formatWon } from '../api/experts';
import { findPhotoStyleId } from '../api/photoStyles';
import {
  createRequest,
  editRequestBody,
  fetchExpertRecommendations,
  getRequestSendError,
  readExpertsState,
  shootRequestBody,
  type RecommendationQuery,
  type RecommendedExpert,
  type RequestCreateBody,
  type RequestDoneState,
  type RequestExpertsState,
} from '../api/requests';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { SpinnerLabel } from '../components/Spinner';
import styles from './RequestExpertsPage.module.css';

const MAX_SELECTION = 5;
// 카드에 보이는 포트폴리오 칸 수 (사진이 모자라면 빈 칸)
const PORTFOLIO_SLOTS = 3;

const TYPE_GUIDE = {
  shoot: '확인 후 촬영 계획과 견적서를 보내요. 촬영 후 구매한 사진은 골라서 편집을 맡길 수 있어요.',
  edit: '확인 후 보정 샘플 1장과 견적서를 보내요.',
};

interface ExpertCardProps {
  expert: RecommendedExpert;
  selected: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
}

function ExpertCard({ expert, selected, onToggle, onOpenProfile }: ExpertCardProps) {
  const { nickname, rating, reviewCount, basePrice, profileImage, portfolioImages } = expert;
  const slots = Array.from({ length: PORTFOLIO_SLOTS }, (_, index) => portfolioImages[index]);

  return (
    <li
      className={selected ? `${styles.card} ${styles.cardSelected}` : styles.card}
      onClick={onToggle}
    >
      <div className={styles.cardTop}>
        {profileImage ? (
          <img className={styles.avatar} src={profileImage} alt="" />
        ) : (
          <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
        )}

        <div className={styles.info}>
          <p className={styles.name}>{nickname}</p>
          <p className={styles.meta}>
            <span>
              ★ {Number(rating).toFixed(1)} ({reviewCount}) · {formatWon(basePrice)}~
            </span>
            <button
              type="button"
              className={styles.profileLink}
              onClick={(event) => {
                event.stopPropagation();
                onOpenProfile();
              }}
            >
              프로필 보기
            </button>
          </p>
        </div>

        {/* 선택 전: 빈 동그라미 / 선택 후: ✓ 선택됨 */}
        <button
          type="button"
          className={selected ? `${styles.select} ${styles.selectOn}` : styles.selectCircle}
          aria-pressed={selected}
          aria-label={`${nickname} ${selected ? '선택 해제' : '선택'}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
        >
          {selected && (
            <>
              <img src={checkIcon} alt="" />
              선택됨
            </>
          )}
        </button>
      </div>

      <ul className={styles.portfolio} aria-label={`${nickname} 포트폴리오`}>
        {slots.map((imageUrl, index) => (
          <li
            key={index}
            className={
              imageUrl ? styles.portfolioItem : `${styles.portfolioItem} ${styles.imageEmpty}`
            }
          >
            {imageUrl && <img src={imageUrl} alt="" />}
          </li>
        ))}
      </ul>
    </li>
  );
}

// 추천 작가를 받기 전: 작가 카드와 같은 크기의 자리
function ExpertCardSkeleton() {
  return (
    <div className={styles.card}>
      <div className={styles.cardTop}>
        <Skeleton width={40} height={40} radius="50%" />
        <div className={styles.info}>
          <Skeleton width="40%" height={15} />
          <Skeleton width="65%" height={12} className={styles.skeletonLine} />
        </div>
      </div>
      <div className={styles.portfolio}>
        {Array.from({ length: PORTFOLIO_SLOTS }, (_, index) => (
          <Skeleton key={index} radius={10} className={styles.portfolioItem} />
        ))}
      </div>
    </div>
  );
}

interface NoExpertsProps {
  title: string;
  text: string;
}

// 조건에 맞는 작가가 없거나 목록을 불러오지 못했을 때
function NoExperts({ title, text }: NoExpertsProps) {
  return (
    <section className={styles.noExperts}>
      <span className={styles.noExpertsIcon}>
        <img src={clockIcon} alt="" />
      </span>
      <h2 className={styles.noExpertsTitle}>{title}</h2>
      <p className={styles.noExpertsText}>{text}</p>
    </section>
  );
}

type ListState =
  | { kind: 'loading' }
  | { kind: 'loaded'; experts: RecommendedExpert[] }
  | { kind: 'error'; title: string; text: string };

// 요청서 조건 → 추천 조회 조건 (촬영은 사진 스타일 소분류 ID와 지역 코드가 있어야 함)
async function toQuery(state: RequestExpertsState): Promise<RecommendationQuery | null> {
  if (state.editForm) return { serviceType: 'EDITING', editItems: state.editForm.items };
  const { form } = state;
  if (!form?.location.regionCode) return null;
  const photoStyleId = await findPhotoStyleId(form.kind);
  if (photoStyleId === null) return null;
  return { serviceType: 'SHOOTING', photoStyleId, regionCode: form.location.regionCode };
}

const INVALID_FORM: ListState = {
  kind: 'error',
  title: '요청서 정보를 확인할 수 없어요',
  text: '요청서를 다시 작성해 주세요.',
};

export function RequestExpertsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // 주소로 바로 들어오면 요청서 값이 없어서 목록을 불러올 수 없음
  const [pageState] = useState(() => readExpertsState(location.state));
  const kind = pageState?.kind ?? (pageState?.form ? 'shoot' : 'edit');
  const [list, setList] = useState<ListState>(pageState ? { kind: 'loading' } : INVALID_FORM);
  const [selectedIds, setSelectedIds] = useState<number[]>(pageState?.selectedIds ?? []);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!pageState) return;
    const controller = new AbortController();
    const excludeIds = pageState.excludeIds ?? [];
    toQuery(pageState)
      .then((query) => {
        if (!query) {
          if (!controller.signal.aborted) setList(INVALID_FORM);
          return;
        }
        return fetchExpertRecommendations(query, controller.signal).then((experts) => {
          if (controller.signal.aborted) return;
          setList({
            kind: 'loaded',
            experts: experts.filter(({ expertId }) => !excludeIds.includes(expertId)),
          });
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const result = getRequestSendError(error);
        if ('onboardingRequired' in result) {
          navigate('/onboarding/terms', { replace: true });
          return;
        }
        setList({
          kind: 'error',
          title: '작가 목록을 불러오지 못했어요',
          text: '잠시 후 다시 시도해 주세요.',
        });
      });
    return () => controller.abort();
  }, [pageState, navigate]);

  // 토스트는 2초 뒤 사라짐
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 주소로 바로 들어온 경우(이전 화면 없음)는 의뢰 메인으로
  const goBack = () => {
    if (location.key === 'default') navigate('/requests');
    else navigate(-1);
  };

  const toggleExpert = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((selectedId) => selectedId !== id));
      return;
    }
    if (selectedIds.length >= MAX_SELECTION) {
      setToast(`최대 ${MAX_SELECTION}명까지 고를 수 있어요`);
      return;
    }
    setSelectedIds([...selectedIds, id]);
  };

  // 프로필을 보고 뒤로 돌아와도 고른 전문가가 남도록 지금 화면 state에 저장해 두고 이동
  const openProfile = (id: number) => {
    if (pageState) {
      navigate(location.pathname, { replace: true, state: { ...pageState, selectedIds } });
    }
    navigate(`/explore/photographers/${id}`);
  };

  const experts = list.kind === 'loaded' ? list.experts : [];

  // 요청서 값과 고른 작가로 요청서 등록 본문을 만듦 (만들 수 없으면 null)
  const buildBody = async (): Promise<RequestCreateBody | null> => {
    if (!pageState) return null;
    const { summary, form, editForm, referenceImageKey } = pageState;
    const note = form?.note ?? editForm?.note ?? '';
    const base = {
      title: summary.title,
      requirement: note.trim() || undefined,
      referenceImageKey,
      expertIds: selectedIds,
    };
    if (editForm) return editRequestBody(editForm, base);
    if (!form?.location.regionCode) return null;
    const photoStyleId = await findPhotoStyleId(form.kind);
    return photoStyleId === null
      ? null
      : shootRequestBody(form, base, photoStyleId, form.location.regionCode);
  };

  // 뒤로 가기로 전문가 선택 화면에 다시 들어오지 않도록 replace 이동
  const send = async () => {
    if (selectedIds.length === 0 || sending || !pageState) return;
    setSending(true);
    try {
      const body = await buildBody();
      if (!body) {
        setToast('요청서 정보를 확인할 수 없어요. 요청서를 다시 작성해 주세요.');
        setSending(false);
        return;
      }
      await createRequest(body);
      const state: RequestDoneState = {
        summary: pageState.summary,
        experts: experts
          .filter(({ expertId }) => selectedIds.includes(expertId))
          .map(({ expertId, nickname, profileImage }) => ({
            id: expertId,
            name: nickname,
            profileImageUrl: profileImage ?? undefined,
          })),
        kind,
      };
      navigate('/requests/done', { replace: true, state });
    } catch (error) {
      const result = getRequestSendError(error);
      if ('onboardingRequired' in result) {
        navigate('/onboarding/terms', { replace: true });
        return;
      }
      setToast(result.message);
      setSending(false);
    }
  };

  const selectedCount = selectedIds.length;
  const noExperts = list.kind === 'loaded' && experts.length === 0;
  const showEmpty = list.kind === 'error' || noExperts;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} aria-label="뒤로 가기" onClick={goBack}>
          <img src={backIcon} alt="" />
        </button>
        <h1 className={styles.title}>전문가 선택</h1>
      </header>

      <div className={styles.content}>
        {pageState && (
          <section className={styles.summary}>
            <p className={styles.summaryTitle}>{pageState.summary.title}</p>
            <p className={styles.summaryDetail}>{pageState.summary.detail}</p>
          </section>
        )}

        {list.kind === 'error' && <NoExperts title={list.title} text={list.text} />}
        {noExperts && (
          <NoExperts
            title="조건에 맞는 작가가 없어요"
            text={
              kind === 'edit'
                ? '보정 항목을 바꿔서 다시 찾아 주세요.'
                : '촬영 종류나 지역을 바꿔서 다시 찾아 주세요.'
            }
          />
        )}

        {!showEmpty && (
          <>
            {pageState?.excludeIds && pageState.excludeIds.length > 0 && (
              <div className={styles.reRequest} role="status">
                <p className={styles.reRequestTitle}>같은 조건으로 작가를 다시 찾았어요</p>
                <p className={styles.reRequestText}>
                  이미 요청한 작가 {pageState.excludeIds.length}명은 빼고 보여 드려요.
                </p>
              </div>
            )}

            <section className={styles.guide}>
              <div className={styles.guideTop}>
                <h2 className={styles.guideTitle}>전문가</h2>
                <span className={styles.count} aria-live="polite">
                  선택한 전문가 {selectedCount}/{MAX_SELECTION}
                </span>
              </div>
              <p className={styles.guideText}>
                {kind === 'edit' ? '보정 전후 사진을' : '포트폴리오를'} 참고해 전문가를 선택해
                주세요. (최대 {MAX_SELECTION}명)
              </p>
            </section>

            {list.kind === 'loading' && (
              <SkeletonGroup label="추천 작가를 불러오는 중" className={styles.list}>
                {Array.from({ length: 3 }, (_, index) => (
                  <ExpertCardSkeleton key={index} />
                ))}
              </SkeletonGroup>
            )}

            <ul className={styles.list}>
              {experts.map((expert) => (
                <ExpertCard
                  key={expert.expertId}
                  expert={expert}
                  selected={selectedIds.includes(expert.expertId)}
                  onToggle={() => toggleExpert(expert.expertId)}
                  onOpenProfile={() => openProfile(expert.expertId)}
                />
              ))}
            </ul>

            <div className={styles.typeGuide}>
              <p>{TYPE_GUIDE[kind]}</p>
            </div>
          </>
        )}
      </div>

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}

      <div className={styles.bottomBar}>
        {showEmpty ? (
          <button type="button" className={styles.sendButton} onClick={goBack}>
            요청서 고치기
          </button>
        ) : (
          <button
            type="button"
            className={styles.sendButton}
            disabled={selectedCount === 0 || sending}
            onClick={send}
          >
            {sending ? (
              <SpinnerLabel text="요청을 보내고 있어요" />
            ) : selectedCount === 0 ? (
              '전문가를 선택해 주세요'
            ) : (
              `선택한 ${selectedCount}명에게 요청 보내기`
            )}
          </button>
        )}
      </div>
    </main>
  );
}
