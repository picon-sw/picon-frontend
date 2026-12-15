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

// ---- 프로필 사진 (온보딩) ----

// 업로드 주소 발급 응답 (URL만 받아서는 저장되지 않음. 온보딩 요청에 imageKey를 넣어야 저장)
interface ProfileImageUploadUrl {
  imageKey: string;
  uploadUrl: string;
  expiresIn: number;
}

// 프로필 사진 1장 업로드 → 온보딩 요청에 넣을 imageKey
// 의뢰 사진과 달리 요청 필드 이름이 fileSize가 아니라 size
export async function uploadProfileImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('JPG, PNG, WebP 사진만 올릴 수 있어요.');
  }
  if (file.size === 0 || file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error('사진은 10MB 이하의 유효한 파일이어야 해요.');
  }

  const { data } = await client.post<ApiResponse<ProfileImageUploadUrl>>(
    '/members/me/profile-image/upload-url',
    { contentType: file.type, size: file.size },
  );
  const result = data.result;
  if (!data.isSuccess || !result?.imageKey || !result.uploadUrl) {
    throw new Error(data.message || '업로드 주소 발급에 실패했어요.');
  }

  // S3 업로드는 인증 헤더가 붙는 공통 client가 아닌 fetch로 (FormData 없이 파일 그대로)
  const response = await fetch(result.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
    credentials: 'omit',
  });
  if (!response.ok) {
    throw new Error(`사진 업로드에 실패했어요. (${response.status})`);
  }

  return result.imageKey;
}
