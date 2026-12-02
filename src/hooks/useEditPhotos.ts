import { useEffect, useRef, useState } from 'react';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_FILE_SIZE, uploadPhoto } from '../api/uploads';

export const MAX_EDIT_PHOTOS = 30;

export type UploadStatus = 'uploading' | 'done' | 'error';

export interface EditPhoto {
  id: string;
  file: File;
  // 미리보기용 브라우저 임시 주소 (업로드 주소 아님)
  previewUrl: string;
  status: UploadStatus;
  // 0~1
  progress: number;
  // 업로드가 끝나면 받는 파일 key
  key: string | null;
}

const isAllowed = (file: File) => ALLOWED_IMAGE_TYPES.includes(file.type);

interface UseEditPhotosOptions {
  // 형식이 다르거나 용량, 장수를 넘어서 빠진 사진이 있을 때
  onReject: (message: string) => void;
}

// 편집 요청서의 보정할 사진 (최대 30장). 고르면 바로 장별로 업로드
export function useEditPhotos({ onReject }: UseEditPhotosOptions) {
  const [photos, setPhotos] = useState<EditPhoto[]>([]);
  const photosRef = useRef(photos);
  const mountedRef = useRef(true);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // 화면을 나가면 미리보기 주소 정리, 끝나지 않은 업로드 결과는 무시
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      photosRef.current.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
    };
  }, []);

  // 업로드 중 삭제된 사진은 id가 없어서 그대로 무시됨
  const update = (id: string, patch: Partial<EditPhoto>) => {
    if (!mountedRef.current) return;
    setPhotos((prev) => prev.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)));
  };

  // 실제 사진 업로드
  const upload = async (id: string, file: File) => {
    update(id, { status: 'uploading', progress: 0, key: null });

    try {
      const { key } = await uploadPhoto(file, (progress) => update(id, { progress }), 'TO_EDIT');

      update(id, { status: 'done', progress: 1, key });
    } catch {
      update(id, { status: 'error' });
    }
  };

  const addPhotos = (files: File[]) => {
    // 1. 파일 형식 검사
    const allowed = files.filter(isAllowed);

    // 2. 파일 용량 검사
    const validFiles = allowed.filter((file) => file.size > 0 && file.size <= MAX_IMAGE_FILE_SIZE);

    // 3. 추가 가능한 사진 장수 확인
    const room = Math.max(0, MAX_EDIT_PHOTOS - photos.length);

    const messages: string[] = [];

    if (allowed.length < files.length) {
      messages.push('JPG, PNG, WebP 사진만 올릴 수 있어요');
    }

    if (validFiles.length < allowed.length) {
      messages.push('사진은 장당 10MB 이하의 유효한 파일이어야 해요');
    }

    if (validFiles.length > room) {
      messages.push(`최대 ${MAX_EDIT_PHOTOS}장까지 올릴 수 있어요`);
    }

    if (messages.length > 0) {
      onReject(messages.join(' / '));
    }

    // 4. 조건을 충족한 사진만 추가
    const added: EditPhoto[] = validFiles.slice(0, room).map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
      progress: 0,
      key: null,
    }));

    if (added.length === 0) return;

    setPhotos((prev) => [...prev, ...added]);

    // 5. 사진별 실제 API 업로드 실행
    added.forEach(({ id, file }) => void upload(id, file));
  };

  const removePhoto = (id: string) => {
    const target = photos.find((photo) => photo.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    setPhotos((prev) => prev.filter((photo) => photo.id !== id));
  };

  const retryPhoto = (id: string) => {
    const target = photos.find((photo) => photo.id === id);
    if (target) void upload(id, target.file);
  };

  return { photos, addPhotos, removePhoto, retryPhoto };
}
