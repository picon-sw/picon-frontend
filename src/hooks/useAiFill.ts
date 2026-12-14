import { useLayoutEffect, useRef, useState } from 'react';
import { setOnboarded } from '../api/authStore';
import {
  fetchRequestDraft,
  getRequestDraftError,
  type DraftServiceType,
  type RequestDraft,
} from '../api/requests';

export type AiFillStatus = 'idle' | 'loading' | 'done' | 'empty' | 'error';

interface UseAiFillOptions {
  imageKey: string | null;
  serviceType: DraftServiceType;
  // 채운 항목이 있으면 true (촬영 종류처럼 목록을 받아야 하면 Promise)
  onFilled: (draft: RequestDraft) => boolean | Promise<boolean>;
}

export function useAiFill({ imageKey, serviceType, onFilled }: UseAiFillOptions) {
  const [result, setResult] = useState<{
    imageKey: string;
    status: AiFillStatus;
    errorMessage?: string;
  } | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useLayoutEffect(() => {
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [imageKey]);

  const current = result?.imageKey === imageKey ? result : null;
  const status = current?.status ?? 'idle';

  const fill = async () => {
    if (!imageKey || activeRequest.current || status === 'done' || status === 'empty') return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setResult({ imageKey, status: 'loading' });

    try {
      const draft = await fetchRequestDraft(serviceType, imageKey, controller.signal);
      if (controller.signal.aborted) return;
      if (!draft.valid) {
        setResult({
          imageKey,
          status: 'error',
          errorMessage: '분석하기 어려운 사진이에요. 다른 참고 사진을 올려 주세요.',
        });
        return;
      }
      const filled = await onFilled(draft);
      if (controller.signal.aborted) return;
      setResult({ imageKey, status: filled ? 'done' : 'empty' });
    } catch (error) {
      if (controller.signal.aborted) return;
      const details = getRequestDraftError(error);
      if (details.onboardingRequired) {
        // RequireAuth가 약관 동의 화면으로 이동시키고 OnboardingGate가 접근을 허용함
        setOnboarded(false);
        return;
      }
      setResult({ imageKey, status: 'error', errorMessage: details.message });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  };

  return { status, errorMessage: current?.errorMessage, fill };
}
