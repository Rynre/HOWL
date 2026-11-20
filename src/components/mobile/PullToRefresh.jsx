import React, { useRef, useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

const THRESHOLD = 70;
const MAX = 110;

/**
 * A scroll container that supports a pull-to-refresh gesture.
 * When `onRefresh` is null the gesture is disabled and it behaves as a
 * normal scrollable region.
 */
export default function PullToRefresh({ onRefresh, children, className }) {
  const containerRef = useRef(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const pulling = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleMove = (e) => {
      if (!onRefresh || !pulling.current || startY.current == null) return;
      const dy = e.touches[0]?.clientY - startY.current;
      if (dy > 0 && el.scrollTop <= 0) {
        e.preventDefault();
        setPull(Math.min(dy * 0.5, MAX));
      } else if (dy <= 0) {
        setPull(0);
      }
    };
    el.addEventListener('touchmove', handleMove, { passive: false });
    return () => el.removeEventListener('touchmove', handleMove);
  }, [onRefresh]);

  const onTouchStart = (e) => {
    const el = containerRef.current;
    if (!el || !onRefresh || refreshing) return;
    if (el.scrollTop <= 0) {
      startY.current = e.touches[0].clientY;
      pulling.current = true;
    } else {
      startY.current = null;
      pulling.current = false;
    }
  };

  const onTouchEnd = async () => {
    if (!pulling.current) return;
    pulling.current = false;
    startY.current = null;
    if (pull >= THRESHOLD && onRefresh) {
      setRefreshing(true);
      setPull(THRESHOLD);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    } else {
      setPull(0);
    }
  };

  const showIndicator = pull > 0 || refreshing;

  return (
    <div
      ref={containerRef}
      className={className}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ overscrollBehaviorY: 'contain' }}
    >
      <div
        style={{
          transform: `translateY(${pull}px)`,
          transition: pulling.current || refreshing ? 'none' : 'transform 0.2s ease',
        }}
      >
        <div
          className="flex items-center justify-center"
          style={{
            height: showIndicator ? Math.max(pull, refreshing ? THRESHOLD : 0) : 0,
            opacity: showIndicator ? Math.min((pull || (refreshing ? THRESHOLD : 0)) / THRESHOLD, 1) : 0,
            transition: pulling.current || refreshing ? 'none' : 'opacity 0.2s ease, height 0.2s ease',
          }}
        >
          <RefreshCw className={`w-5 h-5 text-neutral-500 ${refreshing ? 'animate-spin' : ''}`} />
        </div>
        {children}
      </div>
    </div>
  );
}