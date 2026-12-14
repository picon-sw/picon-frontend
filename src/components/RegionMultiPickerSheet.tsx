import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { formatRegion, REGION_KEYWORD_MAX_LENGTH, searchRegions, type Region } from '../api/places';
import closeIcon from '../assets/icons/explore/close.svg';
import {
  parseRegionFilterValue,
  REGION_FILTER_MAX,
  toRegionFilterValue,
} from '../constants/exploreFilters';
import { BottomSheet } from './BottomSheet';
import { Spinner } from './Spinner';
import styles from './RegionMultiPickerSheet.module.css';

interface RegionMultiPickerSheetProps {
  // 탐색 필터 값 ("코드:이름" 목록)
  value: string[];
  onChange: (value: string[]) => void;
  onClose: () => void;
}

const SEARCH_DELAY_MS = 300;

// 탐색 검색 지역 필터: 시·군·구를 검색해서 여러 개 고름 (서버 제한 20개)
// 시·도 전체 선택은 없음 (서울 25개 구처럼 20개를 넘는 경우가 있음)
export function RegionMultiPickerSheet({ value, onChange, onClose }: RegionMultiPickerSheetProps) {
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  // 최대 개수를 넘겨 고르려 할 때 안내
  const [limitReached, setLimitReached] = useState(false);
  // 방금 바꾼 값. 화면이 다시 그려지기 전에 연달아 눌러도 앞 선택이 사라지지 않게 여기서 이어서 계산
  // (시트가 열려 있는 동안 지역 값은 이 시트에서만 바뀜)
  const latestRef = useRef(value);

  const selected = value.flatMap((item) => parseRegionFilterValue(item) ?? []);
  const selectedCodes = new Set(selected.map(({ regionCode }) => regionCode));

  const codeOf = (item: string) => parseRegionFilterValue(item)?.regionCode;
  const commit = (next: string[]) => {
    latestRef.current = next;
    onChange(next);
  };

  // 입력이 멈추고 잠시 뒤에 검색
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const searching = keyword !== '';
  const regionsQuery = useQuery({
    queryKey: ['regions', keyword],
    queryFn: () => searchRegions(keyword),
    enabled: searching,
  });

  const remove = (regionCode: number) => {
    setLimitReached(false);
    commit(latestRef.current.filter((item) => codeOf(item) !== regionCode));
  };

  const toggle = (region: Region) => {
    const current = latestRef.current;
    if (current.some((item) => codeOf(item) === region.regionCode)) {
      remove(region.regionCode);
      return;
    }
    if (current.length >= REGION_FILTER_MAX) {
      setLimitReached(true);
      return;
    }
    commit([
      ...current,
      toRegionFilterValue({ regionCode: region.regionCode, label: formatRegion(region) }),
    ]);
  };

  const clearAll = () => {
    setLimitReached(false);
    commit([]);
  };

  const renderResults = () => {
    if (!searching) {
      return <p className={styles.status}>시·군·구 이름으로 검색해 주세요 (예: 마포, 해운대)</p>;
    }
    if (regionsQuery.isPending) {
      return (
        <p className={styles.status}>
          <Spinner size={16} />
          지역을 찾고 있어요
        </p>
      );
    }
    if (regionsQuery.isError) {
      return (
        <p className={styles.status}>
          지역을 불러오지 못했어요
          <button type="button" className={styles.retry} onClick={() => regionsQuery.refetch()}>
            다시 시도
          </button>
        </p>
      );
    }
    if (regionsQuery.data.length === 0) {
      return (
        <p className={styles.status}>
          검색 결과가 없어요.
          <br />
          시·군·구 이름으로 검색해 주세요 (예: 성동, 마포)
        </p>
      );
    }
    return (
      <>
        <div className={styles.listHeader}>
          <span>검색 결과 {regionsQuery.data.length}곳</span>
          <span>활동 중인 전문가</span>
        </div>
        <ul className={styles.options}>
          {regionsQuery.data.map((region) => {
            const isSelected = selectedCodes.has(region.regionCode);
            const count = region.activeExpertCount;
            return (
              <li key={region.regionCode}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  className={
                    isSelected ? `${styles.option} ${styles.optionSelected}` : styles.option
                  }
                  onClick={() => toggle(region)}
                >
                  <span className={styles.optionName}>{formatRegion(region)}</span>
                  <span
                    className={count === 0 ? `${styles.count} ${styles.countZero}` : styles.count}
                  >
                    {count}명
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  return (
    <BottomSheet title="지역 (중복 선택 가능)" onClose={onClose}>
      <input
        className={styles.search}
        type="search"
        value={search}
        maxLength={REGION_KEYWORD_MAX_LENGTH}
        placeholder="시·군·구 이름으로 검색"
        aria-label="지역 검색"
        onChange={(event) => setSearch(event.target.value)}
      />

      {selected.length > 0 && (
        <ul className={styles.chips} aria-label="선택한 지역">
          {selected.map(({ regionCode, label }) => (
            <li key={regionCode} className={styles.chip}>
              {label}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`${label} 선택 해제`}
                onClick={() => remove(regionCode)}
              >
                <img src={closeIcon} alt="" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {limitReached && (
        <p className={styles.limit} role="alert">
          최대 {REGION_FILTER_MAX}개까지 선택할 수 있어요
        </p>
      )}

      <div className={styles.results}>{renderResults()}</div>

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.clear}
          disabled={selected.length === 0}
          onClick={clearAll}
        >
          무관
        </button>
        <button type="button" className={styles.done} onClick={onClose}>
          {selected.length > 0 ? `${selected.length}개 선택 완료` : '완료'}
        </button>
      </div>
    </BottomSheet>
  );
}
