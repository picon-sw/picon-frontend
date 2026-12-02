import { useEffect, useRef, useState } from 'react';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_FILE_SIZE, uploadPhoto } from '../api/uploads';

export const MAX_MOOD_PHOTOS = 1;

export type MoodPhoto = { id: string; file: File } & (
  { status: 'uploading' | 'error'; key: null } | { status: 'done'; key: string }
);

interface UseMoodPhotosOptions {
  initialFile?: File;
  initialImageKey?: string;
  onReject: (message: string) => void;
}

export function useMoodPhotos({ initialFile, initialImageKey, onReject }: UseMoodPhotosOptions) {
  const [photos, setPhotos] = useState<MoodPhoto[]>(() =>
    initialFile && initialImageKey
      ? [{ id: crypto.randomUUID(), file: initialFile, status: 'done', key: initialImageKey }]
      : [],
  );
  const activeUpload = useRef<AbortController | null>(null);

  useEffect(() => () => activeUpload.current?.abort(), []);

  const upload = async (id: string, file: File) => {
    activeUpload.current?.abort();
    const controller = new AbortController();
    activeUpload.current = controller;
    setPhotos([{ id, file, status: 'uploading', key: null }]);

    try {
      const { key } = await uploadPhoto(file, () => {}, 'REFERENCE', controller.signal);
      if (!controller.signal.aborted) setPhotos([{ id, file, status: 'done', key }]);
    } catch {
      if (!controller.signal.aborted) setPhotos([{ id, file, status: 'error', key: null }]);
    } finally {
      if (activeUpload.current === controller) activeUpload.current = null;
    }
  };

  const addPhotos = ([file]: File[]) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      onReject('JPG, PNG, WebP 사진만 올릴 수 있어요');
      return;
    }
    if (file.size === 0 || file.size > MAX_IMAGE_FILE_SIZE) {
      onReject('사진은 장당 10MB 이하의 유효한 파일이어야 해요');
      return;
    }
    void upload(crypto.randomUUID(), file);
  };

  const removePhoto = (id: string) => {
    if (photos[0]?.id !== id) return;
    activeUpload.current?.abort();
    activeUpload.current = null;
    setPhotos([]);
  };

  const retryPhoto = (id: string) => {
    const photo = photos[0];
    if (activeUpload.current || photo?.id !== id || photo.status !== 'error') return;
    void upload(id, photo.file);
  };

  return { photos, addPhotos, removePhoto, retryPhoto, imageKey: photos[0]?.key ?? null };
}
