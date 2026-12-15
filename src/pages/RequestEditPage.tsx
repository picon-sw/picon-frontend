import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  createRequest,
  EDIT_INTENSITIES,
  EDIT_ITEMS,
  editRequestBody,
  getRequestSendError,
  loadDraftPhotos,
  readEditFormDraft,
  saveDraftPhotos,
  type EditFormDraft,
  type EditIntensity,
  type EditItem,
  type RequestDoneState,
  type RequestExpertsState,
} from '../api/requests';
import backIcon from '../assets/icons/request/arrow-left.svg';
import { createDirectEditRequest } from '../api/editRequests';
import { formatWon, getExpert, editPriceOf } from '../api/experts';
import { fetchShootRequest, purchasedPhotos, type ShootRequestDetail } from '../api/proposals';
import { AiFillBar } from '../components/AiFillBar';
import { DirectExpertBanner } from '../components/DirectExpertBanner';
import { EditPhotoPicker } from '../components/EditPhotoPicker';
import { MoodPhotoPicker } from '../components/MoodPhotoPicker';
import { PickedEditPhotos } from '../components/PickedEditPhotos';
import { withSubject } from '../utils/korean';
import { useAiFill } from '../hooks/useAiFill';
import { formatDirectExpertSummary, useDirectExpert } from '../hooks/useDirectExpert';
import { useEditPhotos } from '../hooks/useEditPhotos';
import { useMoodPhotos } from '../hooks/useMoodPhotos';
// 앱바 · 카드 · 칩 · 요청 사항 · 하단 버튼은 촬영 요청서와 같은 스타일 사용
import shootStyles from './RequestShootPage.module.css';
import styles from './RequestEditPage.module.css';

const NOTE_MAX_LENGTH = 500;

interface ChipProps {
  label: string;
  selected: boolean;
  role: 'radio' | 'checkbox';
  onClick: () => void;
}

function Chip({ label, selected, role, onClick }: ChipProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      className={selected ? `${shootStyles.chip} ${shootStyles.chipSelected}` : shootStyles.chip}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

// 적어 둔 보정할 사진 (파일과 업로드 key가 다 있을 때만. 새로고침해서 파일이 없으면 다시 올려야 함)
function restoreEditPhotos(draft: EditFormDraft | null): { file: File; key: string }[] {
  if (!draft) return [];
  const files = loadDraftPhotos(draft.photoKey);
  if (files.length === 0 || files.length !== draft.imageKeys.length) return [];
  return files.map((file, index) => ({ file, key: draft.imageKeys[index] }));
}

// 촬영 후 편집 맡기기 주소: ?from=촬영 의뢰 id&photos=고른 사진 id 목록
function readPhotoIds(value: string | null): number[] {
  return (value ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
}

export function RequestEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fromId = searchParams.has('from') ? Number(searchParams.get('from')) : null;
  const pickedIds = readPhotoIds(searchParams.get('photos'));
  const [source, setSource] = useState<ShootRequestDetail | null>(null);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // 전문가 선택에서 돌아왔을 때 적어 둔 값 (처음 들어오면 null)
  const [initial] = useState(() => readEditFormDraft(location.state));
  const {
    photos: editPhotos,
    addPhotos: addEditPhotos,
    removePhoto: removeEditPhoto,
    retryPhoto,
  } = useEditPhotos({ onReject: setToast, initialPhotos: restoreEditPhotos(initial) });
  // 보정 강도 1개와 보정 항목 1개 이상은 꼭 골라야 함 (작가 추천 · 요청서 등록에 필요)
  const [strength, setStrength] = useState<EditIntensity | null>(initial?.intensity ?? null);
  const [items, setItems] = useState<EditItem[]>(initial?.items ?? []);
  const [note, setNote] = useState(initial?.note ?? '');
  const {
    photos,
    addPhotos,
    removePhoto,
    retryPhoto: retryMoodPhoto,
    imageKey,
  } = useMoodPhotos({
    initialFile: loadDraftPhotos(initial?.moodPhotoKey)[0],
    initialImageKey: initial?.referenceImageKey,
    onReject: setToast,
  });

  const {
    status: aiStatus,
    errorMessage: aiError,
    fill,
  } = useAiFill({
    imageKey,
    serviceType: 'EDITING',
    // 생성된 문장은 요청 사항 뒤에 추가, 500자 넘으면 잘라냄
    onFilled: ({ requestText }) => {
      const text = requestText.trim();
      if (!text) return false;
      const next = note.trim() ? `${note}\n${text}` : text;
      if (next.length > NOTE_MAX_LENGTH) {
        setToast(`${NOTE_MAX_LENGTH}자를 넘는 부분은 잘렸어요`);
      }
      const limitedNote = next.slice(0, NOTE_MAX_LENGTH);
      setNote(limitedNote);
      return limitedNote !== note;
    },
  });

  // 촬영 후 편집 맡기기면 원래 촬영 의뢰(구매한 사진 · 작가)를 불러옴
  useEffect(() => {
    if (fromId === null) return;
    let ignore = false;
    fetchShootRequest(fromId).then((result) => {
      if (!ignore) setSource(result);
    });
    return () => {
      ignore = true;
    };
  }, [fromId]);

  const sourceExpert =
    source?.phase === 'purchased' && source.reservedExpertId
      ? getExpert(source.reservedExpertId)
      : null;
  const directExpert = sourceExpert?.acceptsEdit ? sourceExpert : null;
  // 작가 프로필에서 바로 의뢰 (/requests/new/edit?expert={id}). 촬영 후 편집 맡기기와는 따로
  const profile = useDirectExpert();
  const profileRequested = fromId === null && profile.requested;
  const profileExpert = fromId === null ? profile.expert : null;
  const pickedPhotos = source
    ? purchasedPhotos(source).filter((photo) => pickedIds.includes(photo.id))
    : [];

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

  const toggleItem = (item: EditItem) => {
    setItems(items.includes(item) ? items.filter((value) => value !== item) : [...items, item]);
  };

  // 보정할 사진이 1장 이상이고, 모두 업로드가 끝나야 다음으로
  // 촬영 후 편집 맡기기는 구매한 사진에서 1장 이상 골랐으면 됨
  const canSubmit =
    (photos.length === 0 || imageKey !== null) &&
    strength !== null &&
    items.length > 0 &&
    (fromId !== null
      ? directExpert !== null && pickedPhotos.length > 0 && !sending
      : (!profileRequested || (profileExpert !== null && !sending)) &&
        editPhotos.length > 0 &&
        editPhotos.every(({ status }) => status === 'done'));
  // 보정 항목은 누른 순서가 아니라 화면에 보이는 순서로
  const orderedItems = EDIT_ITEMS.filter(({ code }) => items.includes(code));
  const itemText = orderedItems.map(({ label }) => label).join(', ');
  const strengthLabel = EDIT_INTENSITIES.find(({ code }) => code === strength)?.label;

  const summaryOf = (photoCount: number) => ({
    // 제목 규칙: 사진 편집 - N장 (의뢰 메인 카드와 같음)
    title: `사진 편집 - ${photoCount}장`,
    detail: [
      `사진 ${photoCount}장`,
      strengthLabel ? `보정 강도 ${strengthLabel}` : null,
      itemText || null,
    ]
      .filter((part): part is string => part !== null)
      .join(' · '),
  });

  // 같은 작가에게 바로 요청 (전문가 선택 없이 요청 완료로)
  const sendDirect = async () => {
    if (!canSubmit || !source || !directExpert) return;
    setSending(true);
    try {
      await createDirectEditRequest({
        expertId: directExpert.id,
        sourceRequestId: source.id,
        photos: pickedPhotos.map(({ url }) => url),
        strength: strengthLabel ?? null,
        items: orderedItems.map(({ label }) => label),
        note: note.trim(),
      });
      const { id, name, profileImageUrl } = directExpert;
      const state: RequestDoneState = {
        summary: summaryOf(pickedPhotos.length),
        experts: [{ id, name, profileImageUrl }],
        kind: 'edit',
      };
      navigate('/requests/done', { replace: true, state });
    } catch {
      setToast('요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.');
      setSending(false);
    }
  };

  // 작가 프로필에서 바로 의뢰: 전문가 선택 없이 그 작가에게 요청서 등록
  const sendToProfileExpert = async () => {
    if (!canSubmit || strength === null || !profileExpert) return;
    setSending(true);
    const imageKeys = editPhotos.flatMap(({ key }) => (key ? [key] : []));
    const summary = summaryOf(editPhotos.length);
    try {
      const body = editRequestBody(
        {
          intensity: strength,
          items: orderedItems.map(({ code }) => code),
          imageKeys,
          note: note.trim(),
        },
        {
          title: summary.title,
          requirement: note.trim() || undefined,
          referenceImageKey: imageKey ?? undefined,
          expertIds: [profileExpert.expertId],
        },
      );
      await createRequest(body);
      const { expertId, nickname, profileImage } = profileExpert;
      const state: RequestDoneState = {
        summary,
        experts: [{ id: expertId, name: nickname, profileImageUrl: profileImage ?? undefined }],
        kind: 'edit',
      };
      navigate('/requests/done', { replace: true, state });
    } catch (error) {
      const result = getRequestSendError(error, { direct: true });
      if ('onboardingRequired' in result) {
        navigate('/onboarding/terms', { replace: true });
        return;
      }
      setToast(result.message);
      setSending(false);
    }
  };

  // 다시 고르기: 사진 고르기 화면으로 (고른 사진 유지)
  const repick = () => {
    if (!source) return;
    navigate(`/requests/${source.id}/edit-photos`, {
      replace: true,
      state: { selectedIds: pickedPhotos.map(({ id }) => id) },
    });
  };

  // 요청서는 전문가 선택 화면에서 작가를 고르고 보낼 때 저장
  const goToExperts = () => {
    if (!canSubmit || strength === null) return;
    const imageKeys = editPhotos.flatMap(({ key }) => (key ? [key] : []));
    // 뒤로 와서 다시 고칠 수 있게 지금 화면 기록에 적어 둔 값 저장
    const editDraft: EditFormDraft = {
      intensity: strength,
      items,
      note,
      photoKey: saveDraftPhotos(editPhotos.map(({ file }) => file)),
      imageKeys,
      moodPhotoKey: saveDraftPhotos(photos.map(({ file }) => file)),
      referenceImageKey: imageKey ?? undefined,
    };
    navigate(`${location.pathname}${location.search}`, { replace: true, state: { editDraft } });
    const state: RequestExpertsState = {
      summary: summaryOf(editPhotos.length),
      kind: 'edit',
      editForm: {
        intensity: strength,
        items: orderedItems.map(({ code }) => code),
        imageKeys,
        note: note.trim(),
      },
      referenceImageKey: imageKey ?? undefined,
    };
    navigate('/requests/new/experts', { state });
  };

  return (
    <main className={shootStyles.page}>
      <header className={shootStyles.header}>
        <button type="button" className={shootStyles.back} aria-label="뒤로 가기" onClick={goBack}>
          <img src={backIcon} alt="" />
        </button>
        <h1 className={shootStyles.title}>요청서 작성</h1>
      </header>

      <div className={shootStyles.content}>
        <p
          className={shootStyles.intro}
          role={profileRequested && profile.error ? 'alert' : undefined}
        >
          {directExpert
            ? `${withSubject(directExpert.name)} 확인하고 샘플과 견적을 보내 드려요.`
            : profileExpert
              ? `${withSubject(profileExpert.nickname)} 확인하고 샘플과 견적을 보내 드려요.`
              : profileRequested && profile.error
                ? '작가 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
                : profileRequested && profile.loading
                  ? '작가 정보를 불러오는 중이에요.'
                  : '전문가를 골라 견적을 받아보세요.'}
        </p>

        <div className={shootStyles.form}>
          {directExpert && source ? (
            <>
              <DirectExpertBanner
                name={directExpert.name}
                profileImageUrl={directExpert.profileImageUrl}
                title={`${directExpert.name}에게 바로 편집을 맡겨요`}
                text={`${source.title}에서 구매한 사진 · 1장 ${formatWon(editPriceOf(directExpert))}~`}
              />
              <PickedEditPhotos
                photos={pickedPhotos.map(({ url }) => url)}
                expertName={directExpert.name}
                onRepick={repick}
              />
            </>
          ) : (
            <>
              {profileExpert && (
                <DirectExpertBanner
                  name={profileExpert.nickname}
                  profileImageUrl={profileExpert.profileImage}
                  text={formatDirectExpertSummary(profileExpert, 'EDITING')}
                />
              )}
              <EditPhotoPicker
                photos={editPhotos}
                onAdd={addEditPhotos}
                onRemove={removeEditPhoto}
                onRetry={retryPhoto}
              />
            </>
          )}

          <section className={shootStyles.card}>
            <h2 className={shootStyles.cardTitle}>보정 옵션</h2>
            <p className={styles.guide}>보정 강도와 항목을 골라 주세요</p>

            <div className={styles.group}>
              <span className={styles.groupLabel} id="edit-strength">
                보정 강도
              </span>
              <div className={shootStyles.chips} role="radiogroup" aria-labelledby="edit-strength">
                {EDIT_INTENSITIES.map(({ code, label }) => (
                  <Chip
                    key={code}
                    label={label}
                    role="radio"
                    selected={strength === code}
                    onClick={() => setStrength(code)}
                  />
                ))}
              </div>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel} id="edit-items">
                보정 항목 <span className={styles.groupHint}>여러 개 선택</span>
              </span>
              <div className={shootStyles.chips} role="group" aria-labelledby="edit-items">
                {EDIT_ITEMS.map(({ code, label }) => (
                  <Chip
                    key={code}
                    label={label}
                    role="checkbox"
                    selected={items.includes(code)}
                    onClick={() => toggleItem(code)}
                  />
                ))}
              </div>
            </div>
          </section>

          <MoodPhotoPicker
            photos={photos}
            onAdd={addPhotos}
            onRemove={removePhoto}
            onRetry={retryMoodPhoto}
            disabled={sending}
          />

          <section className={`${shootStyles.card} ${shootStyles.noteCard}`}>
            <h2 className={shootStyles.cardTitle}>요청 사항 · 선택</h2>
            <label className={shootStyles.noteGuide} htmlFor="edit-note">
              사진별로 원하는 보정이 있다면 적어 주세요
            </label>
            <textarea
              id="edit-note"
              className={shootStyles.note}
              value={note}
              rows={3}
              maxLength={NOTE_MAX_LENGTH}
              placeholder="예) 턱선만 살짝, 피부는 자연스럽게 해 주세요."
              readOnly={aiStatus === 'loading'}
              onChange={(event) => setNote(event.target.value)}
            />
            <span className={shootStyles.counter}>
              {note.length}/{NOTE_MAX_LENGTH}
            </span>
          </section>
        </div>
      </div>

      {toast && (
        <p className={shootStyles.toast} role="status">
          {toast}
        </p>
      )}

      <div className={shootStyles.footer}>
        {imageKey !== null && (
          <div className={shootStyles.aiBar}>
            <AiFillBar
              status={aiStatus}
              errorMessage={aiError}
              disabled={sending}
              idleMessage="사진 분위기로 요청 사항을 채워드릴게요"
              onFill={fill}
            />
          </div>
        )}
        <div className={shootStyles.bottomBar}>
          <button
            type="button"
            className={shootStyles.nextButton}
            disabled={!canSubmit}
            onClick={
              fromId !== null ? sendDirect : profileRequested ? sendToProfileExpert : goToExperts
            }
          >
            {directExpert
              ? `${directExpert.name}에게 요청 보내기`
              : profileExpert
                ? `${profileExpert.nickname}에게 요청 보내기`
                : '작가 고르러 가기'}
          </button>
        </div>
      </div>
    </main>
  );
}
