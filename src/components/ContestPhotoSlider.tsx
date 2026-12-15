import { useState } from 'react';
import styles from './ContestPhotoSlider.module.css';

interface ContestPhotoSliderProps {
  imageUrls: string[];
  // 화면 읽기 프로그램용 사진 이름 (예: 작품명)
  label: string;
  // 사진마다 왼쪽 위에 붙일 표시 (예: 편집 부문 '보정 전' · '보정 후')
  slideLabels?: string[];
}

// 콘테스트 상세 사진. 편집 부문처럼 2장 이상이면 옆으로 넘기고 사진 오른쪽 아래에 '1/2' 표시
// 사진을 불러오지 못하면 대체 화면 + 다시 불러오기
// TODO: 상세 API 연동 시 다시 불러오기에서 상세를 다시 조회해 새 사진 주소(Pre-signed URL, 10분 유효) 받기
export function ContestPhotoSlider({ imageUrls, label, slideLabels }: ContestPhotoSliderProps) {
  const [index, setIndex] = useState(0);
  // 불러오지 못한 사진 순서
  const [failed, setFailed] = useState<number[]>([]);
  // 다시 불러오기를 누를 때마다 사진을 새로 요청
  const [reloadCount, setReloadCount] = useState(0);
  const multiple = imageUrls.length > 1;

  const retry = (imageIndex: number) => {
    setFailed((prev) => prev.filter((item) => item !== imageIndex));
    setReloadCount((prev) => prev + 1);
  };

  return (
    <div className={styles.slider}>
      <ul
        className={styles.track}
        aria-label={label}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth > 0) setIndex(Math.round(scrollLeft / clientWidth));
        }}
      >
        {imageUrls.map((imageUrl, imageIndex) => {
          const slideLabel = slideLabels?.[imageIndex];
          return (
            <li key={imageUrl + imageIndex} className={styles.slide}>
              {failed.includes(imageIndex) ? (
                <div className={styles.fallback} role="alert">
                  <p>사진을 불러오지 못했어요</p>
                  <button
                    type="button"
                    className={styles.retryButton}
                    onClick={() => retry(imageIndex)}
                  >
                    다시 불러오기
                  </button>
                </div>
              ) : (
                <img
                  key={reloadCount}
                  src={imageUrl}
                  alt={
                    slideLabel
                      ? `${label} ${slideLabel} 사진`
                      : multiple
                        ? `${label} ${imageIndex + 1}번째 사진`
                        : label
                  }
                  onError={() => setFailed((prev) => [...prev, imageIndex])}
                />
              )}
              {slideLabel && (
                <span className={styles.badge} aria-hidden="true">
                  {slideLabel}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {/* 사진이 1장이어도 같은 높이를 비워 둬서 아래 내용 위치를 맞춤 */}
      <p className={styles.count} aria-hidden="true">
        {multiple && `${index + 1}/${imageUrls.length}`}
      </p>
    </div>
  );
}
