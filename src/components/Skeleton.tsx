import type { CSSProperties, ReactNode } from 'react';
import styles from './Skeleton.module.css';

interface SkeletonProps {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  // 기본 6px. 동그라미는 '50%'
  radius?: CSSProperties['borderRadius'];
  className?: string;
}

// 불러오는 동안 내용 자리를 채우는 회색 박스 (반짝임 포함)
export function Skeleton({ width, height, radius, className }: SkeletonProps) {
  return (
    <span
      className={className ? `${styles.skeleton} ${className}` : styles.skeleton}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

interface SkeletonGroupProps {
  // 스크린 리더용 안내
  label?: string;
  className?: string;
  children: ReactNode;
}

// 스켈레톤 묶음. 화면에는 박스만, 스크린 리더에는 안내 문구만 전달
export function SkeletonGroup({ label = '불러오는 중', className, children }: SkeletonGroupProps) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className={styles.srOnly}>{label}</span>
      {children}
    </div>
  );
}
