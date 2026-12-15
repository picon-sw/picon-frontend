import styles from './DirectExpertBanner.module.css';

interface DirectExpertBannerProps {
  name: string;
  profileImageUrl?: string | null;
  // 없으면 'OO에게 바로 요청해요'
  title?: string;
  // 작가 지역·분야·금액 요약 등
  text: string;
}

// 작가 프로필에서 바로 의뢰할 때 요청서 위에 보이는 안내
export function DirectExpertBanner({
  name,
  profileImageUrl,
  title,
  text,
}: DirectExpertBannerProps) {
  return (
    <section className={styles.banner} aria-label="요청할 작가">
      {profileImageUrl ? (
        <img className={styles.avatar} src={profileImageUrl} alt="" />
      ) : (
        <span className={`${styles.avatar} ${styles.avatarEmpty}`} />
      )}
      <div className={styles.info}>
        <p className={styles.title}>{title ?? `${name}에게 바로 요청해요`}</p>
        <p className={styles.text}>{text}</p>
      </div>
    </section>
  );
}
