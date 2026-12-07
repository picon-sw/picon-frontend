import type { ShootKind } from '../constants/requestOptions';
import { client, type ApiResponse } from './client';

// 사진 스타일 (대분류 > 중분류 > 소분류). 평면 목록이고 부모는 upperPhotoStyleId로 연결
interface PhotoStyle {
  photoStyleId: number;
  name: string;
  // 대분류는 null
  upperPhotoStyleId: number | null;
}

// 목록은 앱을 쓰는 동안 바뀌지 않아서 한 번만 받아 둠 (실패하면 다음에 다시 받음)
let cached: Promise<PhotoStyle[]> | null = null;

function fetchPhotoStyles(): Promise<PhotoStyle[]> {
  cached ??= client
    .get<ApiResponse<PhotoStyle[]>>('/photo-styles')
    .then(({ data }) => {
      if (!data.result) throw new Error('사진 스타일 응답이 비어 있어요');
      return data.result;
    })
    .catch((error: unknown) => {
      cached = null;
      throw error;
    });
  return cached;
}

// 요청서에서 고른 촬영 종류(이름) → 소분류 ID. 서버에 없는 이름이면 null
export async function findPhotoStyleId({
  category,
  subcategory,
  detail,
}: ShootKind): Promise<number | null> {
  const styles = await fetchPhotoStyles();
  const childOf = (upperId: number | null, name: string | null) =>
    styles.find((style) => style.upperPhotoStyleId === upperId && style.name === name);

  const top = childOf(null, category);
  const middle = top ? childOf(top.photoStyleId, subcategory) : undefined;
  const leaf = middle ? childOf(middle.photoStyleId, detail) : undefined;
  return leaf?.photoStyleId ?? null;
}
