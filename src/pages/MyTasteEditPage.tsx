import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  fetchMyPageSummary,
  getPreferencesError,
  MAX_MOODS,
  MOODS,
  SERVICE_TYPE_LABEL,
  updatePreferences,
  type Mood,
  type MyPageSummary,
  type ServiceType,
} from '../api/members';
import { PageHeader } from '../components/PageHeader';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import styles from './MyTasteEditPage.module.css';

// 관심 분야 버튼 순서 (온보딩 · 마이페이지 표기와 같음)
const SERVICE_TYPES: ServiceType[] = ['SHOOTING', 'SHOOTING_EDITING', 'EDITING'];

interface TasteFormProps {
  initial: MyPageSummary;
  onSaved: () => Promise<void>;
  onToast: (message: string) => void;
}

// 관심 분야 1개 + 사진 취향 1~3개. 처음 값은 마이페이지 응답
function TasteForm({ initial, onSaved, onToast }: TasteFormProps) {
  const [serviceType, setServiceType] = useState<ServiceType | null>(initial.serviceType);
  const [moods, setMoods] = useState<Mood[]>(initial.moods);
  const [saving, setSaving] = useState(false);

  const toggleMood = (mood: Mood) => {
    setMoods((prev) => {
      if (prev.includes(mood)) return prev.filter((item) => item !== mood);
      if (prev.length >= MAX_MOODS) return prev;
      return [...prev, mood];
    });
  };

  // 서버 응답 순서가 다를 수 있어 순서 말고 값으로 비교
  const changed =
    serviceType !== initial.serviceType ||
    moods.length !== initial.moods.length ||
    moods.some((mood) => !initial.moods.includes(mood));
  const valid =
    serviceType !== null &&
    moods.length >= 1 &&
    moods.length <= MAX_MOODS &&
    new Set(moods).size === moods.length;
  const canSave = valid && changed && !saving;

  const save = async () => {
    if (!canSave || serviceType === null) return;
    setSaving(true);
    try {
      // 바꾸지 않은 값도 함께 보냄 (전체 교체)
      await updatePreferences({ serviceType, moods });
      await onSaved();
    } catch (error) {
      setSaving(false);
      const reason = getPreferencesError(error);
      // 401은 client에서 재발급 → 실패하면 로그인 화면으로 이동
      if (reason === 'unauthorized') return;
      onToast(
        reason === 'invalid'
          ? '선택한 취향을 다시 확인해 주세요.'
          : reason === 'notOnboarded'
            ? '회원 정보 입력을 먼저 완료해 주세요.'
            : '저장하지 못했어요. 다시 시도해 주세요.',
      );
    }
  };

  return (
    <>
      <section aria-labelledby="field-title">
        <h2 id="field-title" className={styles.sectionTitle}>
          관심 분야
        </h2>
        <div className={styles.fields} role="radiogroup" aria-labelledby="field-title">
          {SERVICE_TYPES.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={serviceType === item}
              className={
                serviceType === item ? `${styles.field} ${styles.fieldActive}` : styles.field
              }
              onClick={() => setServiceType(item)}
            >
              {SERVICE_TYPE_LABEL[item]}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="tags-title">
        <div className={styles.tagsHeader}>
          <h2 id="tags-title" className={styles.sectionTitle}>
            사진 취향
          </h2>
          <span className={styles.count} aria-live="polite">
            {moods.length}/{MAX_MOODS}
          </span>
        </div>
        <p className={styles.hint}>1개 이상, 최대 {MAX_MOODS}개까지 고를 수 있어요.</p>

        <ul className={styles.tags}>
          {MOODS.map(({ code, label }) => {
            const selected = moods.includes(code);
            // 3개를 다 고르면 나머지는 누를 수 없게
            const disabled = !selected && moods.length >= MAX_MOODS;
            return (
              <li key={code}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  className={selected ? `${styles.tag} ${styles.tagActive}` : styles.tag}
                  onClick={() => toggleMood(code)}
                >
                  #{label}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <button
        type="button"
        className={styles.saveButton}
        disabled={!canSave}
        onClick={() => void save()}
      >
        {saving ? '저장 중…' : '저장하기'}
      </button>
    </>
  );
}

// 내 취향 설정 수정 (마이페이지 → 내 취향 설정 '수정')
export function MyTasteEditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // 마이페이지와 같은 응답 (관심 분야 · 사진 취향을 처음 값으로)
  const summaryQuery = useQuery({ queryKey: ['members', 'me'], queryFn: fetchMyPageSummary });

  // 안내 문구는 2초 뒤 사라짐
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 저장 성공 → 마이페이지 정보를 다시 받고 마이페이지로
  const handleSaved = async () => {
    await queryClient.invalidateQueries({ queryKey: ['members', 'me'] });
    navigate('/my');
  };

  const renderForm = () => {
    // 처음 받은 값으로만 폼을 채움 (다시 조회돼도 고르던 값은 유지)
    if (summaryQuery.data) {
      return <TasteForm initial={summaryQuery.data} onSaved={handleSaved} onToast={setToast} />;
    }
    if (summaryQuery.isError) {
      return (
        <div className={styles.status} role="alert">
          <p>내 취향을 불러오지 못했어요.</p>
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
    return (
      <SkeletonGroup label="내 취향을 불러오는 중">
        <Skeleton height={56} radius={15} className={styles.skeletonFields} />
        <Skeleton height={120} radius={15} className={styles.skeletonTags} />
      </SkeletonGroup>
    );
  };

  return (
    <main className={styles.page}>
      <PageHeader title="내 취향 설정" backTo="/my" />

      <p className={styles.description}>고른 취향은 마이페이지에 표시돼요.</p>

      {renderForm()}

      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}
    </main>
  );
}
