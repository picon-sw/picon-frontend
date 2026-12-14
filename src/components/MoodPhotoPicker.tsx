import { useEffect, useRef } from 'react';
import { ALLOWED_IMAGE_TYPES } from '../api/uploads';
import closeIcon from '../assets/icons/explore/close.svg';
import { MAX_MOOD_PHOTOS, type MoodPhoto } from '../hooks/useMoodPhotos';
import styles from './MoodPhotoPicker.module.css';
import { Spinner } from './Spinner';

interface MoodPhotoPickerProps {
  photos: MoodPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  disabled?: boolean;
  // 선택 항목이면 제목 옆에 (선택) 표시
  optional?: boolean;
}

function MoodPhotoPreview({ file, alt }: { file: File; alt: string }) {
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    const url = URL.createObjectURL(file);
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <img ref={imageRef} className={styles.photo} alt={alt} />;
}

// 참고 사진 카드. 올린 순서대로 왼쪽 정렬, + 칸은 마지막 사진 오른쪽
export function MoodPhotoPicker({
  photos,
  onAdd,
  onRemove,
  onRetry,
  disabled,
  optional,
}: MoodPhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section className={styles.card}>
      <div className={styles.top}>
        <h2 className={styles.title}>
          참고 사진{optional && <span className={styles.optional}> (선택)</span>}
        </h2>
        <span className={styles.limit}>사진 {MAX_MOOD_PHOTOS}장</span>
      </div>

      <ul className={styles.slots}>
        {photos.map(({ id, file }, index) => (
          <li key={id} className={styles.slot}>
            <MoodPhotoPreview file={file} alt={`참고 사진 ${index + 1}`} />
            <button
              type="button"
              className={styles.remove}
              aria-label={`참고 사진 ${index + 1} 삭제`}
              disabled={disabled}
              onClick={() => onRemove(id)}
            >
              <img src={closeIcon} alt="" />
            </button>
          </li>
        ))}

        {photos.length < MAX_MOOD_PHOTOS && (
          <li>
            <button
              type="button"
              className={`${styles.slot} ${styles.add}`}
              aria-label="참고 사진 추가"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              +
            </button>
          </li>
        )}
      </ul>

      {photos[0]?.status === 'uploading' && (
        <span className={styles.status} role="status">
          <Spinner size={16} />
          참고 사진을 올리고 있어요
        </span>
      )}
      {photos[0]?.status === 'error' && (
        <div className={styles.status}>
          <span role="status">참고 사진을 올리지 못했어요</span>
          <button type="button" disabled={disabled} onClick={() => onRetry(photos[0].id)}>
            다시 시도
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        className={styles.fileInput}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        disabled={disabled}
        multiple={MAX_MOOD_PHOTOS > 1}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          onAdd(Array.from(event.target.files ?? []));
          // 같은 파일을 다시 골라도 onChange가 오도록 비움
          event.target.value = '';
        }}
      />
    </section>
  );
}
