import { client, type ApiResponse } from './client';

// 사진 종류
export type ImageType = 'REFERENCE' | 'TO_EDIT';

// 사진 업로드 결과
export interface UploadResult {
  // 요청서에는 파일 key만 담음 (Pre-signed URL은 저장하지 않음)
  key: string;
}

// 업로드 URL 발급 API 응답
interface UploadUrlResult {
  expiresIn: number;
  images: {
    imageType: ImageType;
    imageKey: string;
    uploadUrl: string;
  }[];
}

// 허용되는 파일 형식 및 최대 용량
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024;

// 사진 1장 업로드
export async function uploadPhoto(
  file: File,
  onProgress: (ratio: number) => void,
  imageType: ImageType = 'TO_EDIT',
  signal?: AbortSignal,
): Promise<UploadResult> {
  // 1. 파일 형식 검사
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('JPG, PNG, WebP 사진만 올릴 수 있어요.');
  }

  // 2. 파일 용량 검사
  if (file.size === 0 || file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error('사진은 장당 10MB 이하의 유효한 파일이어야 해요.');
  }

  onProgress(0);

  // 3. 백엔드에 사진 업로드 URL 발급 요청
  const { data } = await client.post<ApiResponse<UploadUrlResult>>(
    '/requests/images/upload-urls',
    { images: [{ imageType, contentType: file.type, fileSize: file.size }] },
    { signal },
  );

  // 4. 응답 확인
  const image = data.result?.images?.[0];
  if (!data.isSuccess || image?.imageType !== imageType || !image.imageKey || !image.uploadUrl) {
    throw new Error(data.message || '업로드 주소 발급에 실패했어요.');
  }

  const { imageKey, uploadUrl } = image;

  // 5. 발급받은 URL로 실제 사진 업로드
  // S3 업로드는 공통 client가 아닌 fetch 사용
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type,
    },
    body: file,
    credentials: 'omit',
    signal,
  });

  // 6. 업로드 성공 여부 확인
  if (!response.ok) {
    throw new Error(`사진 업로드에 실패했어요. (${response.status})`);
  }

  onProgress(1);

  // 7. 의뢰 등록에 사용할 이미지 key 반환
  return { key: imageKey };
}
