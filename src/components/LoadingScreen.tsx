import { useSyncExternalStore } from 'react';
import styles from './LoadingScreen.module.css';

// 조리개 날개 선과 가운데 구멍 (viewBox 72 기준). 열림 ↔ 닫힘 사이를 오감
const BLADES_OPEN =
  'M36 16L69.7 35.5M53.3 26L53.3 65M53.3 46L19.6 65.5M36 56L2.3 36.5M18.7 46L18.7 7M18.7 26L52.4 6.5';
const BLADES_CLOSED =
  'M36 32L66.8 49.8M39.5 34L39.5 69.6M39.5 38L8.7 55.8M36 40L5.2 22.2M32.5 38L32.5 2.4M32.5 34L63.3 16.2';
const HOLE_OPEN = '36,16 53.3,26 53.3,46 36,56 18.7,46 18.7,26';
const HOLE_CLOSED = '36,32 39.5,34 39.5,38 36,40 32.5,38 32.5,34';
const DURATION = '1.6s';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

// SVG 안의 <animate>는 CSS 미디어 쿼리로 멈출 수 없어서 직접 확인
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );
}

interface LoadingScreenProps {
  // 조리개 아래 안내 문구. 없으면 스크린 리더에만 "불러오는 중"
  message?: string;
}

// 화면 전체를 기다릴 때 쓰는 조리개 스피너 (로그인 · 새로고침 직후 로그인 확인)
// 빨리 끝나면 깜빡이지 않도록 0.3초 뒤에 나타남
export function LoadingScreen({ message }: LoadingScreenProps) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div className={styles.screen} role="status">
      <svg className={styles.aperture} width="72" height="72" viewBox="0 0 72 72" fill="none">
        <circle cx="36" cy="36" r="33.75" fill="#eaf6fc" stroke="#70b9df" strokeWidth="4.5" />
        <polygon points={HOLE_OPEN} fill="#fff">
          {!reducedMotion && (
            <animate
              attributeName="points"
              values={`${HOLE_OPEN};${HOLE_CLOSED};${HOLE_OPEN}`}
              dur={DURATION}
              calcMode="spline"
              keySplines="0.4 0 0.2 1;0.4 0 0.2 1"
              repeatCount="indefinite"
            />
          )}
        </polygon>
        <path d={BLADES_OPEN} stroke="#70b9df" strokeWidth="4.5" strokeLinecap="round">
          {!reducedMotion && (
            <animate
              attributeName="d"
              values={`${BLADES_OPEN};${BLADES_CLOSED};${BLADES_OPEN}`}
              dur={DURATION}
              calcMode="spline"
              keySplines="0.4 0 0.2 1;0.4 0 0.2 1"
              repeatCount="indefinite"
            />
          )}
        </path>
      </svg>
      {message ? (
        <p className={styles.message}>{message}</p>
      ) : (
        <span className={styles.srOnly}>불러오는 중</span>
      )}
    </div>
  );
}
