import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import backIcon from '../assets/icons/request/arrow-left.svg';
import calendarIcon from '../assets/icons/request/calendar-box.svg';
import clockIcon from '../assets/icons/request/clock.svg';
import mapIcon from '../assets/icons/request/map.svg';
import { formatWon } from '../api/experts';
import { MOODS as MOOD_CODES } from '../api/members';
import { findPhotoStyleId, findPhotoStyleNames } from '../api/photoStyles';
import { formatLocation, type ShootLocation } from '../api/places';
import {
  createRequest,
  formatShootSchedule,
  getRequestSendError,
  loadDraftPhotos,
  readShootFormDraft,
  saveDraftPhotos,
  shootRequestBody,
  type RequestDoneState,
  type RequestExpertsState,
  type ShootFormDraft,
} from '../api/requests';
import { AiFillBar } from '../components/AiFillBar';
import { DatePickerSheet } from '../components/DatePickerSheet';
import { DirectExpertBanner } from '../components/DirectExpertBanner';
import { MoodPhotoPicker } from '../components/MoodPhotoPicker';
import { RegionPickerSheet } from '../components/RegionPickerSheet';
import { TimePickerSheet } from '../components/TimePickerSheet';
import {
  applyAiShootKind,
  BUDGETS,
  MAX_MOODS,
  MOODS,
  SHOOT_CATEGORY_NAMES,
  isShootKindDone,
  shootDetails,
  shootSubcategories,
  type Budget,
  type ShootKind,
} from '../constants/requestOptions';
import { useAiFill } from '../hooks/useAiFill';
import {
  formatDirectExpertSummary,
  specialtyPrice,
  useDirectExpert,
} from '../hooks/useDirectExpert';
import { useMoodPhotos } from '../hooks/useMoodPhotos';
import { addDays, addMonths, formatMonthDay, startOfToday, toDateKey } from '../utils/date';
import { withSubject } from '../utils/korean';
import styles from './RequestShootPage.module.css';

const MIN_PEOPLE = 1;
const MAX_PEOPLE = 20;
const NOTE_MAX_LENGTH = 500;
// 희망 날짜: 오늘 + 4일 ~ 오늘 + 1개월
const DATE_MIN_DAYS = 4;
const DATE_MAX_MONTHS = 1;

interface ChipGroupProps<T extends string> {
  label: string;
  options: readonly T[];
  // 고른 값 (여러 개 고르는 칩이면 여러 개)
  selected: readonly string[];
  // 여러 개 고르는 칩이면 true (체크박스 역할)
  multiple?: boolean;
  // 고를 수 없는 값 (예: 바로 의뢰 작가의 최소 견적보다 낮은 예산)
  disabledOptions?: readonly T[];
  onToggle: (value: T) => void;
}

// 칩 선택 (단일: 라디오, 여러 개: 체크박스 역할로 키보드 선택 가능)
function ChipGroup<T extends string>({
  label,
  options,
  selected,
  multiple = false,
  disabledOptions = [],
  onToggle,
}: ChipGroupProps<T>) {
  return (
    <div className={styles.chips} role={multiple ? 'group' : 'radiogroup'} aria-label={label}>
      {options.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={isSelected}
            className={isSelected ? `${styles.chip} ${styles.chipSelected}` : styles.chip}
            disabled={disabledOptions.includes(option)}
            onClick={() => onToggle(option)}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

interface PickFieldProps {
  label: string;
  value: string | null;
  placeholder: string;
  icon: string;
  onClick: () => void;
}

// 누르면 바텀시트가 열리는 선택 칸 (값 + 정사각 테두리 아이콘)
function PickField({ label, value, placeholder, icon, onClick }: PickFieldProps) {
  return (
    <button type="button" className={styles.pick} aria-haspopup="dialog" onClick={onClick}>
      <span className={styles.pickLabel}>{label}</span>
      <span className={styles.pickValue}>
        <span className={value ? styles.pickText : `${styles.pickText} ${styles.placeholder}`}>
          {value ?? placeholder}
        </span>
        <span className={styles.pickIcon}>
          <img src={icon} alt="" />
        </span>
      </span>
    </button>
  );
}

export function RequestShootPage() {
  const navigate = useNavigate();
  const routerLocation = useLocation();
  // 작가 프로필에서 바로 의뢰하면 그 작가 (날짜·시간·지역·예산은 일반 의뢰와 같이 고름)
  const {
    requested: directRequested,
    expert: directExpert,
    loading: directLoading,
    error: directError,
  } = useDirectExpert();
  const directPrice = directExpert ? specialtyPrice(directExpert, 'SHOOTING') : null;
  const [sending, setSending] = useState(false);
  // 전문가 선택 등에서 돌아왔을 때 적어 둔 값 (처음 들어오면 null)
  const [initial] = useState(() => readShootFormDraft(routerLocation.state));
  // 희망 날짜는 'YYYY-MM-DD', 희망 시간은 'HH:mm'
  const [date, setDate] = useState<string | null>(initial?.date ?? null);
  const [time, setTime] = useState<string | null>(initial?.time ?? null);
  // 날짜를 바꿔서 시간이 지워졌을 때 안내
  const [timeReset, setTimeReset] = useState(false);
  const [location, setLocation] = useState<ShootLocation | null>(initial?.location ?? null);
  const [openSheet, setOpenSheet] = useState<'date' | 'time' | 'location' | null>(null);
  const [people, setPeople] = useState(initial?.people ?? 1);
  const [budget, setBudget] = useState<Budget | null>(initial?.budget ?? null);
  // 소분류가 생기기 전에 저장된 값이면 detail이 없을 수 있어 null로 채움
  const [kind, setKind] = useState<ShootKind | null>(() =>
    initial?.kind ? { ...initial.kind, detail: initial.kind.detail ?? null } : null,
  );
  const [moods, setMoods] = useState<string[]>(initial?.moods ?? []);
  const [note, setNote] = useState(initial?.note ?? '');
  const [toast, setToast] = useState<string | null>(null);
  const { photos, addPhotos, removePhoto, retryPhoto, imageKey } = useMoodPhotos({
    initialFile: loadDraftPhotos(initial?.photoKey)[0],
    initialImageKey: initial?.referenceImageKey,
    onReject: setToast,
  });

  const {
    status: aiStatus,
    errorMessage: aiError,
    fill,
  } = useAiFill({
    imageKey,
    serviceType: 'SHOOTING',
    onFilled: async ({ moods: codes, requestText, ...categoryIds }) => {
      // 촬영 종류: AI가 준 분류 ID → 이름. 목록을 못 받으면 촬영 종류만 건너뜀
      const kindNames = await findPhotoStyleNames(categoryIds).catch(() => null);
      const nextKind = kindNames ? applyAiShootKind(kind, kindNames) : kind;
      const kindChanged = nextKind !== kind;
      if (kindChanged) setKind(nextKind);

      const labels = [...new Set(codes)]
        .map((code) => MOOD_CODES.find((mood) => mood.code === code)?.label)
        .filter((label): label is string => label !== undefined && MOODS.includes(label))
        .slice(0, MAX_MOODS);
      if (labels.length > 0) setMoods(labels);

      const text = requestText.trim();
      if (!text) return labels.length > 0 || kindChanged;
      const next = note.trim() ? `${note}\n${text}` : text;
      if (next.length > NOTE_MAX_LENGTH) {
        setToast(`${NOTE_MAX_LENGTH}자를 넘는 부분은 잘렸어요`);
      }
      const limitedNote = next.slice(0, NOTE_MAX_LENGTH);
      setNote(limitedNote);
      return limitedNote !== note || labels.length > 0 || kindChanged;
    },
  });

  // 토스트는 2초 뒤 사라짐
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 주소로 바로 들어온 경우(이전 화면 없음)는 의뢰 메인으로
  const goBack = () => {
    if (routerLocation.key === 'default') navigate('/requests');
    else navigate(-1);
  };

  const changeDate = (next: string) => {
    // 날짜가 바뀌면 고른 시간은 그 날짜에 안 맞을 수 있어서 초기화
    if (next !== date && time !== null) {
      setTime(null);
      setTimeReset(true);
    }
    setDate(next);
    setOpenSheet(null);
  };

  const openTimeSheet = () => {
    // 시간은 날짜를 먼저 골라야 함
    if (date === null) {
      setToast('희망 날짜를 먼저 골라 주세요');
      return;
    }
    setOpenSheet('time');
  };

  const changeCategory = (category: ShootKind['category']) => {
    if (kind?.category === category) return;
    setKind({ category, subcategory: null, detail: null });
  };

  // 중분류를 바꾸면 고른 소분류는 초기화
  const changeSubcategory = (subcategory: string) => {
    if (!kind || kind.subcategory === subcategory) return;
    setKind({ ...kind, subcategory, detail: null });
  };

  const toggleMood = (mood: string) => {
    if (moods.includes(mood)) {
      setMoods(moods.filter((item) => item !== mood));
      return;
    }
    if (moods.length >= MAX_MOODS) {
      setToast(`분위기는 최대 ${MAX_MOODS}개까지 고를 수 있어요`);
      return;
    }
    setMoods([...moods, mood]);
  };

  const subcategories = kind ? shootSubcategories(kind.category) : [];
  const details = kind ? shootDetails(kind) : [];
  const canSubmit =
    // 바로 의뢰는 작가 정보를 불러와야 보낼 수 있음
    (!directRequested || directExpert !== null) &&
    date !== null &&
    time !== null &&
    location !== null &&
    budget !== null &&
    // 참고 사진은 선택. 다만 올리는 중이거나 실패한 사진이 있으면 끝날 때까지(또는 지울 때까지) 기다림
    (photos.length === 0 || imageKey !== null) &&
    isShootKindDone(kind) &&
    moods.length > 0;

  // 요청서는 전문가 선택 화면에서 작가를 고르고 보낼 때 저장 (바로 의뢰는 여기서 바로 저장)
  const goToExperts = async () => {
    if (!canSubmit || sending || date === null || time === null || location === null) return;
    if (budget === null || !isShootKindDone(kind)) return;
    // 뒤로 와서 다시 고칠 수 있게 지금 화면 기록에 적어 둔 값 저장
    const draft: ShootFormDraft = {
      date,
      time,
      location,
      people,
      budget,
      kind,
      moods,
      note,
      photoKey: saveDraftPhotos(photos.map(({ file }) => file)),
      referenceImageKey: imageKey ?? undefined,
      notice: initial?.notice,
      excludeIds: initial?.excludeIds,
    };
    navigate(`${routerLocation.pathname}${routerLocation.search}`, {
      replace: true,
      state: { draft },
    });
    const summary = {
      // 제목 규칙: 상세 주소 + 스냅
      title: `${location.detail} 스냅`,
      detail: `${formatShootSchedule(date, time)} · ${formatLocation(location)} · 촬영 인원 ${people}명`,
    };

    // 바로 의뢰: 전문가 선택 없이 그 작가에게 바로 보냄
    if (directExpert) {
      if (sending) return;
      setSending(true);
      try {
        const photoStyleId = await findPhotoStyleId(kind);
        if (photoStyleId === null || !location.regionCode) {
          setToast('요청서 정보를 확인할 수 없어요. 촬영 종류와 지역을 다시 골라 주세요.');
          setSending(false);
          return;
        }
        const base = {
          title: summary.title,
          requirement: note.trim() || undefined,
          referenceImageKey: imageKey ?? undefined,
          expertIds: [directExpert.expertId],
        };
        const form = { date, time, location, people, budget, kind, moods, note: note.trim() };
        await createRequest(shootRequestBody(form, base, photoStyleId, location.regionCode));
        const { expertId, nickname, profileImage } = directExpert;
        const state: RequestDoneState = {
          summary,
          experts: [{ id: expertId, name: nickname, profileImageUrl: profileImage ?? undefined }],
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
      return;
    }

    const state: RequestExpertsState = {
      summary,
      form: { date, time, location, people, budget, kind, moods, note: note.trim() },
      referenceImageKey: imageKey ?? undefined,
      excludeIds: initial?.excludeIds,
    };
    navigate('/requests/new/experts', { state });
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} aria-label="뒤로 가기" onClick={goBack}>
          <img src={backIcon} alt="" />
        </button>
        <h1 className={styles.title}>요청서 작성</h1>
      </header>

      <div className={styles.content}>
        {directExpert && (
          <div className={styles.direct}>
            <DirectExpertBanner
              name={directExpert.nickname}
              profileImageUrl={directExpert.profileImage}
              text={formatDirectExpertSummary(directExpert, 'SHOOTING')}
            />
          </div>
        )}
        <p className={styles.intro} role={directError ? 'alert' : undefined}>
          {directError
            ? '작가 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
            : directExpert
              ? `${withSubject(directExpert.nickname)} 확인하고 견적을 보내 드려요.`
              : directLoading
                ? '작가 정보를 불러오는 중이에요.'
                : '전문가를 골라 견적을 받아보세요.'}
        </p>

        <div className={styles.form}>
          <section className={styles.card} aria-label="촬영 일정">
            <div className={styles.schedule}>
              <PickField
                label="희망 날짜"
                value={date ? formatMonthDay(date) : null}
                placeholder="선택해 주세요"
                icon={calendarIcon}
                onClick={() => setOpenSheet('date')}
              />
              <PickField
                label="희망 시간"
                value={time}
                placeholder="시간 선택"
                icon={clockIcon}
                onClick={openTimeSheet}
              />
            </div>
            {timeReset && time === null ? (
              <p className={styles.warning} role="alert">
                날짜가 바뀌어서 시간을 다시 골라 주세요
              </p>
            ) : (
              // 다시 요청할 때 날짜·시간을 비워서 들어온 경우 안내 (둘 다 고르면 사라짐)
              initial?.notice &&
              (date === null || time === null) && (
                <p className={styles.warning} role="alert">
                  {initial.notice}
                </p>
              )
            )}

            <div className={styles.schedule}>
              <PickField
                label="촬영 지역"
                value={location ? formatLocation(location) : null}
                placeholder="선택해 주세요"
                icon={mapIcon}
                onClick={() => setOpenSheet('location')}
              />
            </div>

            <div className={styles.people}>
              <span className={styles.peopleLabel}>인원</span>
              <div className={styles.stepper}>
                <button
                  type="button"
                  className={styles.stepButton}
                  aria-label="인원 줄이기"
                  disabled={people <= MIN_PEOPLE}
                  onClick={() => setPeople(people - 1)}
                >
                  −
                </button>
                <span className={styles.peopleCount} aria-live="polite">
                  {people}명
                </span>
                <button
                  type="button"
                  className={styles.stepButton}
                  aria-label="인원 늘리기"
                  disabled={people >= MAX_PEOPLE}
                  onClick={() => setPeople(people + 1)}
                >
                  +
                </button>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>예산</h2>
            <ChipGroup
              label="예산"
              options={BUDGETS}
              selected={budget ? [budget] : []}
              onToggle={setBudget}
            />
            {directExpert && directPrice !== null && (
              <p className={styles.budgetNote}>
                {directExpert.nickname}의 최소 견적은 {formatWon(directPrice)}이에요
              </p>
            )}
          </section>

          <MoodPhotoPicker
            photos={photos}
            onAdd={addPhotos}
            onRemove={removePhoto}
            onRetry={retryPhoto}
            disabled={sending}
            optional
          />

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>촬영 종류</h2>
            <ChipGroup
              label="촬영 종류"
              options={SHOOT_CATEGORY_NAMES}
              selected={kind ? [kind.category] : []}
              onToggle={changeCategory}
            />
            {kind && subcategories.length > 0 && (
              <>
                <p className={styles.subLabel}>{kind.category} · 세부 종류</p>
                <ChipGroup
                  label={`${kind.category} 세부 종류`}
                  options={subcategories}
                  selected={kind.subcategory ? [kind.subcategory] : []}
                  onToggle={changeSubcategory}
                />
              </>
            )}
            {kind?.subcategory && details.length > 0 && (
              <>
                <p className={styles.subLabel}>{kind.subcategory} · 세부 종류</p>
                <ChipGroup
                  label={`${kind.subcategory} 세부 종류`}
                  options={details}
                  selected={kind.detail ? [kind.detail] : []}
                  onToggle={(detail) => setKind({ ...kind, detail })}
                />
              </>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardTitleRow}>
              <h2 className={styles.cardTitle}>분위기</h2>
              <span className={styles.cardHint}>최대 {MAX_MOODS}개 선택</span>
            </div>
            <ChipGroup
              label="분위기"
              options={MOODS}
              selected={moods}
              multiple
              onToggle={toggleMood}
            />
          </section>

          <section className={`${styles.card} ${styles.noteCard}`}>
            <h2 className={styles.cardTitle}>요청 사항 · 선택</h2>
            <label className={styles.noteGuide} htmlFor="request-note">
              꼭 찍고 싶은 컷이 있다면 적어 주세요
            </label>
            <textarea
              id="request-note"
              className={styles.note}
              value={note}
              rows={3}
              maxLength={NOTE_MAX_LENGTH}
              readOnly={aiStatus === 'loading'}
              onChange={(event) => setNote(event.target.value)}
            />
            <span className={styles.counter}>
              {note.length}/{NOTE_MAX_LENGTH}
            </span>
          </section>
        </div>
      </div>

      {openSheet === 'date' && (
        <DatePickerSheet
          title="희망 날짜"
          value={date}
          minDate={toDateKey(addDays(startOfToday(), DATE_MIN_DAYS))}
          maxDate={toDateKey(addMonths(startOfToday(), DATE_MAX_MONTHS))}
          guide="4일 후부터 한 달 안의 날짜를 고를 수 있어요"
          onSelect={changeDate}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'time' && date !== null && (
        <TimePickerSheet
          date={date}
          value={time}
          onSelect={(next) => {
            setTime(next);
            setTimeReset(false);
            setOpenSheet(null);
          }}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'location' && (
        <RegionPickerSheet
          value={location}
          onSelect={(next) => {
            setLocation(next);
            setOpenSheet(null);
          }}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}

      <div className={styles.footer}>
        {imageKey !== null && (
          <div className={styles.aiBar}>
            <AiFillBar
              status={aiStatus}
              errorMessage={aiError}
              disabled={sending}
              idleMessage="촬영 종류, 분위기와 요청 사항을 채워드릴게요"
              onFill={fill}
            />
          </div>
        )}
        <div className={styles.bottomBar}>
          <button
            type="button"
            className={styles.nextButton}
            disabled={!canSubmit || sending}
            onClick={goToExperts}
          >
            {directExpert ? `${directExpert.nickname}에게 요청 보내기` : '작가 고르러 가기'}
          </button>
        </div>
      </div>
    </main>
  );
}
