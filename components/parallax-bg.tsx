"use client";

import { useEffect, useRef } from "react";

export function ParallaxBg() {
  const spot1Ref = useRef<HTMLDivElement>(null);
  const spot2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId: number;
    let lastY = window.scrollY;

    function update() {
      const y = window.scrollY;
      if (y !== lastY) {
        lastY = y;
        if (spot1Ref.current) spot1Ref.current.style.transform = `translateY(${y * 0.18}px)`;
        if (spot2Ref.current) spot2Ref.current.style.transform = `translateY(${-y * 0.10}px)`;
      }
      rafId = requestAnimationFrame(update);
    }

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        ref={spot1Ref}
        className="absolute -left-24 -top-24 h-[700px] w-[700px]"
        style={{
          background: "radial-gradient(ellipse at 40% 40%, rgba(255,111,50,0.11) 0%, transparent 65%)",
          willChange: "transform",
        }}
      />
      <div
        ref={spot2Ref}
        className="absolute -bottom-24 -right-24 h-[600px] w-[600px]"
        style={{
          background: "radial-gradient(ellipse at 60% 60%, rgba(255,111,50,0.07) 0%, transparent 65%)",
          willChange: "transform",
        }}
      />
    </div>
  );
}
