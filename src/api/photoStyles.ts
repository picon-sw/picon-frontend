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

// AI 초안의 분류 ID (대분류 · 중분류 · 소분류). 분석이 불확실한 단계는 null
export interface DraftCategoryIds {
  categoryGroupId: number | null;
  categoryTypeId: number | null;
  categoryId: number | null;
}

// 분류 ID → 이름 (대분류부터). 가장 아래 ID에서 위로 따라 올라가고,
// 함께 온 위 단계 ID와 어긋나거나 목록에 없는 ID면 null
export async function findPhotoStyleNames({
  categoryGroupId,
  categoryTypeId,
  categoryId,
}: DraftCategoryIds): Promise<string[] | null> {
  const ids = [categoryGroupId, categoryTypeId, categoryId];
  const depth = ids.findLastIndex((id) => id !== null) + 1;
  if (depth === 0) return null;

  const styles = await fetchPhotoStyles();
  const byId = new Map(styles.map((style) => [style.photoStyleId, style]));
  const chain: PhotoStyle[] = [];
  let current = byId.get(ids[depth - 1] as number);
  while (current) {
    chain.unshift(current);
    current = current.upperPhotoStyleId === null ? undefined : byId.get(current.upperPhotoStyleId);
  }
  if (chain.length !== depth || chain[0].upperPhotoStyleId !== null) return null;
  const matches = chain.every(
    (style, level) => ids[level] === null || ids[level] === style.photoStyleId,
  );
  return matches ? chain.map((style) => style.name) : null;
}
