"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./recipes.module.css";

const SETTLE_MS = 90;

/** Dải ảnh vuốt ngang được bằng tay; index đổi từ ngoài (ảnh nhỏ, nút, phím) thì tự trượt theo. */
export function PhotoTrack({
  index,
  onIndexChange,
  animated = true,
  children,
}: {
  index: number;
  onIndexChange: (index: number) => void;
  /** false = nhảy thẳng tới ảnh (dải ảnh đang bị che phía sau) */
  animated?: boolean;
  children: ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(false);
  // Ảnh mà code đang trượt tới; null = người xem đang tự vuốt
  const target = useRef<number | null>(null);

  const positionOf = (track: HTMLElement) => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const goTo = useCallback((next: number, behavior: ScrollBehavior) => {
    const track = trackRef.current;
    if (!track || Math.abs(track.scrollLeft - next * track.clientWidth) < 1) return;
    target.current = next;
    track.scrollTo({ left: next * track.clientWidth, behavior });
  }, []);

  useLayoutEffect(() => {
    const track = trackRef.current;
    // Vừa vuốt tới đúng ảnh này thì để trình duyệt tự canh, không trượt lại
    if (!track || (mounted.current && target.current === null && positionOf(track) === index)) return;
    const smooth = mounted.current && animated && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    mounted.current = true;
    goTo(index, smooth ? "smooth" : "instant");
  }, [index, animated, goTo]);

  // Xoay màn hình / đổi kích thước: giữ nguyên ảnh đang xem
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let width = track.clientWidth;
    const observer = new ResizeObserver(() => {
      if (track.clientWidth === width) return;
      width = track.clientWidth;
      goTo(indexRef.current, "instant");
    });
    observer.observe(track);
    return () => {
      observer.disconnect();
      clearTimeout(settleTimer.current);
    };
  }, [goTo]);

  const releaseTarget = () => {
    target.current = null;
  };

  return (
    <div
      ref={trackRef}
      className={styles.track}
      onPointerDown={releaseTarget}
      onWheel={releaseTarget}
      onScroll={(event) => {
        // Chờ trượt xong mới báo, tránh báo nhầm các ảnh lướt qua giữa chừng
        const track = event.currentTarget;
        clearTimeout(settleTimer.current);
        settleTimer.current = setTimeout(() => {
          const position = positionOf(track);
          const wanted = target.current;
          target.current = null;
          if (wanted === null) {
            if (position !== indexRef.current) onIndexChange(position);
          } else if (position !== wanted) {
            goTo(wanted, "instant");
          }
        }, SETTLE_MS);
      }}>
      {children}
    </div>
  );
}
