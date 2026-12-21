'use client';

import { useRef, useEffect } from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

export default function ScrollProgress() {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const progressRef = useScrollProgress(!isMobile);
  const barRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (isMobile || reducedMotion) return;

    let raf: number;
    const update = () => {
      const pct = Math.round(progressRef.current * 100);
      if (barRef.current) {
        barRef.current.style.transform = `scaleY(${progressRef.current})`;
      }
      if (labelRef.current) {
        labelRef.current.textContent = `${pct}%`;
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [isMobile, reducedMotion, progressRef]);

  if (isMobile || reducedMotion) return null;

  return (
    <div className="fixed right-6 top-1/2 -translate-y-1/2 z-[9998] hidden md:flex flex-col items-center gap-3">
      {/* Top section label — text-shadow keeps it legible over video frames */}
      <span
        className="font-mono text-[9px] text-[#A8AFA4] tracking-[0.1em]"
        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.9)' }}
      >
        SCROLL
      </span>
      {/* Bar track — dark backing keeps it visible over bright video frames */}
      <div className="w-[5px] h-[40vh] bg-black/50 p-[1px]">
        <div className="w-full h-full bg-[#23271F] relative overflow-hidden">
          {/* Bar fill */}
          <div
            ref={barRef}
            className="absolute bottom-0 left-0 w-full bg-[#CCFF00] origin-bottom"
            style={{ transform: 'scaleY(0)' }}
          />
        </div>
      </div>
      {/* Percentage label */}
      <span
        ref={labelRef}
        className="font-mono text-[10px] text-[#CCFF00] tracking-[0.1em] font-bold"
        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.9)' }}
      >
        0%
      </span>
    </div>
  );
}
