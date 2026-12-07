import { useState } from 'react';
import styles from './ContestPhotoSlider.module.css';

interface ContestPhotoSliderProps {
  imageUrls: string[];
  // 화면 읽기 프로그램용 사진 이름 (예: 작품명)
  label: string;
}

// 콘테스트 상세 사진. 편집 부문처럼 2장 이상이면 옆으로 넘기고 사진 오른쪽 아래에 '1/2' 표시
export function ContestPhotoSlider({ imageUrls, label }: ContestPhotoSliderProps) {
  const [index, setIndex] = useState(0);
  const multiple = imageUrls.length > 1;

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
        {imageUrls.map((imageUrl, imageIndex) => (
          <li key={imageUrl + imageIndex} className={styles.slide}>
            <img src={imageUrl} alt={multiple ? `${label} ${imageIndex + 1}번째 사진` : label} />
          </li>
        ))}
      </ul>
      {/* 사진이 1장이어도 같은 높이를 비워 둬서 아래 내용 위치를 맞춤 */}
      <p className={styles.count} aria-hidden="true">
        {multiple && `${index + 1}/${imageUrls.length}`}
      </p>
    </div>
  );
}
