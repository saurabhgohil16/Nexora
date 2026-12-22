import { useEffect, useRef, useState } from "react";

type RevealCallback = (revealed: boolean) => void;

interface ObserverBucket {
  observer: IntersectionObserver;
  callbacks: Map<Element, RevealCallback>;
}

const observerPool = new Map<string, ObserverBucket>();

function getSharedObserver(threshold: number, rootMargin: string): ObserverBucket {
  const key = `${threshold}::${rootMargin}`;
  const existing = observerPool.get(key);
  if (existing) return existing;

  const callbacks = new Map<Element, RevealCallback>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const cb = callbacks.get(entry.target);
          if (cb) {
            cb(true);
            callbacks.delete(entry.target);
          }
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold, rootMargin }
  );

  const bucket = { observer, callbacks };
  observerPool.set(key, bucket);
  return bucket;
}

export interface UseScrollRevealOptions {
  threshold?: number;
  rootMargin?: string;
  disabled?: boolean;
}

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.08,
  rootMargin = "0px 0px -32px 0px",
  disabled = false,
}: UseScrollRevealOptions = {}) {
  const ref = useRef<T | null>(null);
  const [isRevealed, setIsRevealed] = useState(() => {
    if (disabled) return true;
    if (typeof window === "undefined") return true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return true;
    }
    return typeof IntersectionObserver === "undefined";
  });

  useEffect(() => {
    if (disabled || isRevealed) return;
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setIsRevealed(true);
      return;
    }

    const bucket = getSharedObserver(threshold, rootMargin);
    bucket.callbacks.set(el, (revealed) => {
      if (revealed) setIsRevealed(true);
    });
    bucket.observer.observe(el);

    return () => {
      bucket.callbacks.delete(el);
      bucket.observer.unobserve(el);
    };
  }, [disabled, isRevealed, rootMargin, threshold]);

  return { ref, isRevealed };
}
