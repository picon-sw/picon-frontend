import styles from './Spinner.module.css';

type SpinnerTone = 'blue' | 'current';

interface SpinnerProps {
  // 지름(px). 버튼 18, 안내 문구 앞 16, 목록 아래 24
  size?: number;
  // 흰 배경 위 = blue, 버튼 안 = current (버튼 글자색을 따라감)
  tone?: SpinnerTone;
  // 스크린 리더용 안내. 옆에 보이는 문구가 있으면 비워 둠
  label?: string;
}

const STROKE_WIDTH = 2.5;

// 작은 링 스피너 (버튼 · 안내 문구 · 다음 페이지 불러오기)
export function Spinner({ size = 20, tone = 'blue', label }: SpinnerProps) {
  const radius = (size - STROKE_WIDTH) / 2;
  const center = size / 2;

  return (
    <span
      className={`${styles.spinner} ${styles[tone]}`}
      role={label ? 'status' : undefined}
      aria-hidden={label ? undefined : true}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none">
        <circle
          className={styles.track}
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={STROKE_WIDTH}
        />
        <path
          className={styles.arc}
          d={`M${center} ${center - radius}A${radius} ${radius} 0 0 1 ${center + radius} ${center}`}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
        />
      </svg>
      {label && <span className={styles.srOnly}>{label}</span>}
    </span>
  );
}

interface SpinnerLabelProps {
  // 스피너 옆에 보이는 문구 (예: 보내는 중이에요)
  text: string;
}

// 버튼 안에서 요청을 기다리는 동안 보여 줄 스피너 + 문구
export function SpinnerLabel({ text }: SpinnerLabelProps) {
  return (
    <span className={styles.label}>
      <Spinner size={18} tone="current" />
      {text}
    </span>
  );
}
