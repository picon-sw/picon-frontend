import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  fetchExpertDetail,
  SPECIALTY_LABEL,
  type ExpertDetail,
  type ExploreSpecialty,
} from '../api/explore';
import { shortenRegionName } from '../api/places';
import { formatWon } from '../api/experts';

export interface DirectExpertResult {
  // 주소에 ?expert=가 있어 바로 의뢰 중인지
  requested: boolean;
  expert: ExpertDetail | null;
  loading: boolean;
  // 작가 정보를 불러오지 못함 (없는 작가 · 잘못된 id 포함). 이때는 요청을 보낼 수 없음
  error: boolean;
}

// 주소의 작가 id가 양의 정수가 아니면 서버도 400이라 요청하지 않음
function parseExpertId(value: string | null): number | null {
  const id = Number(value);
  return value !== null && Number.isSafeInteger(id) && id > 0 ? id : null;
}

// 작가 프로필의 바로 의뢰하기 (/requests/new?expert={id})로 들어온 작가
export function useDirectExpert(): DirectExpertResult {
  const [searchParams] = useSearchParams();
  const requested = searchParams.has('expert');
  const expertId = parseExpertId(searchParams.get('expert'));
  const query = useQuery({
    queryKey: ['expertDetail', expertId],
    queryFn: () => fetchExpertDetail(expertId as number),
    enabled: expertId !== null,
    retry: false,
  });

  if (!requested) return { requested, expert: null, loading: false, error: false };
  return {
    requested,
    expert: query.data ?? null,
    loading: expertId !== null && query.isPending,
    error: expertId === null || query.isError,
  };
}

// 이 분야를 하는 작가인지 (분야가 다르면 의뢰 등록이 404)
export function hasSpecialty(expert: ExpertDetail, specialty: ExploreSpecialty): boolean {
  return expert.specialties.some(({ name }) => name === specialty);
}

// 이 분야의 기본 가격 (분야가 없으면 null)
export function specialtyPrice(expert: ExpertDetail, specialty: ExploreSpecialty): number | null {
  return expert.specialties.find(({ name }) => name === specialty)?.basePrice ?? null;
}

// 예: 서울 마포구 외 2곳 · 촬영·편집 · 30,000원~ (분야를 주면 서울 마포구 외 2곳 · 촬영 80,000원~)
export function formatDirectExpertSummary(
  expert: ExpertDetail,
  specialty?: ExploreSpecialty,
): string {
  const [firstRegion, ...otherRegions] = expert.regions;
  const region = firstRegion
    ? `${shortenRegionName(firstRegion.name)}${otherRegions.length > 0 ? ` 외 ${otherRegions.length}곳` : ''}`
    : null;
  if (specialty) {
    const price = specialtyPrice(expert, specialty);
    const field = `${SPECIALTY_LABEL[specialty]}${price !== null ? ` ${formatWon(price)}~` : ''}`;
    return [region, field].filter((part): part is string => part !== null).join(' · ');
  }
  const fields = expert.specialties.map(({ name }) => SPECIALTY_LABEL[name]).join('·') || null;
  const prices = expert.specialties.map(({ basePrice }) => basePrice);
  const price = prices.length > 0 ? `${formatWon(Math.min(...prices))}~` : null;
  return [region, fields, price].filter((part): part is string => part !== null).join(' · ');
}
