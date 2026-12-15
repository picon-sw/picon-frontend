// 한국 시간(KST) 기준 날짜 계산. 콘테스트 기간 · 투표일처럼 서버가 한국 날짜로 판단하는 값에 사용

export const DAY_MS = 24 * 60 * 60 * 1000;
// 한국 시간 (UTC+9, 서머타임 없음)
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 기기 시간대와 상관없이 한국 시간 기준 오늘 ('YYYY-MM-DD')
export function kstToday(): string {
  return new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// UTC 일시(ISO 8601) → 한국 날짜 ('YYYY-MM-DD')
export function toKstDateKey(isoDateTime: string): string {
  return new Date(Date.parse(isoDateTime) + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// 다음 한국 시간 자정까지 남은 시간 (자정 직후에 실행되도록 1초 여유)
export function msUntilKstMidnight(): number {
  return DAY_MS - ((Date.now() + KST_OFFSET_MS) % DAY_MS) + 1000;
}

// 'YYYY-MM-DD' 두 날짜 사이 일수
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}
