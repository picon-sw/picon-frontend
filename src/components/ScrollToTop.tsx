import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';

// 다른 화면으로 이동하면 스크롤을 맨 위로 올림. 화면은 그리지 않음
// 뒤로가기·앞으로가기(POP)는 건드리지 않음
export function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP') return;
    window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
}
