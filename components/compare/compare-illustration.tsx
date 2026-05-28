"use client";

export function CompareIllustration() {
  const leftWindows: Array<{ x: number; y: number }> = [];
  for (const fy of [107, 147, 187, 227, 267, 307, 347]) {
    for (const fx of [162, 203, 244]) {
      leftWindows.push({ x: fx, y: fy });
    }
  }

  const rightWindows: Array<{ x: number; y: number }> = [];
  for (const fy of [167, 207, 247, 287, 347]) {
    for (const fx of [590, 631, 672, 713]) {
      rightWindows.push({ x: fx, y: fy });
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: "transparent" }}>
      <svg
        viewBox="0 0 900 480"
        className="h-[260px] w-full sm:h-[340px]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground */}
        <rect x="0" y="394" width="900" height="5" fill="#B0C2CD" />
        <rect x="0" y="399" width="900" height="81" fill="#C8D8E2" opacity="0.4" />

        {/* ── LEFT BUILDING: tall HQ tower ── */}
        {/* Main tower body */}
        <rect x="130" y="78" width="170" height="316" rx="3" fill="#D6E1EA" />
        {/* Facade panels */}
        <rect x="130" y="78" width="170" height="316" rx="3" fill="none" stroke="#C4D2DC" strokeWidth="1" />
        {/* Rooftop structure */}
        <rect x="168" y="58" width="94" height="22" rx="2" fill="#C4D2DC" />
        <rect x="186" y="44" width="58" height="16" rx="2" fill="#BBCAD5" />
        {/* Ventilation pipes */}
        <rect x="144" y="60" width="8" height="20" rx="1" fill="#AEBDC9" />
        <rect x="278" y="64" width="8" height="16" rx="1" fill="#AEBDC9" />
        <rect x="260" y="56" width="6" height="24" rx="1" fill="#AEBDC9" />
        {/* Entrance */}
        <rect x="183" y="340" width="64" height="54" rx="2" fill="#AEBDC9" />
        <rect x="196" y="340" width="16" height="54" fill="#9BADB9" opacity="0.4" />
        <rect x="218" y="340" width="16" height="54" fill="#9BADB9" opacity="0.4" />
        {/* Steps */}
        <rect x="174" y="390" width="82" height="5" rx="1" fill="#AEBDC9" />
        {/* Windows – left tower */}
        {leftWindows.map((w, i) => (
          <rect
            key={i}
            x={w.x}
            y={w.y}
            width="22"
            height="26"
            rx="1"
            fill="#EAF2F8"
            opacity="0.85"
          />
        ))}

        {/* ── RIGHT BUILDING: research facility ── */}
        {/* Main block */}
        <rect x="558" y="138" width="192" height="256" rx="3" fill="#D6E1EA" />
        <rect x="558" y="138" width="192" height="256" rx="3" fill="none" stroke="#C4D2DC" strokeWidth="1" />
        {/* Lab wing extension */}
        <rect x="750" y="210" width="80" height="184" rx="3" fill="#BBCAD5" />
        {/* Rooftop ventilation columns */}
        <rect x="576" y="118" width="14" height="22" rx="2" fill="#AEBDC9" />
        <rect x="600" y="112" width="14" height="28" rx="2" fill="#AEBDC9" />
        <rect x="624" y="120" width="14" height="20" rx="2" fill="#AEBDC9" />
        <rect x="680" y="116" width="14" height="24" rx="2" fill="#AEBDC9" />
        <rect x="704" y="124" width="14" height="16" rx="2" fill="#AEBDC9" />
        {/* Loading / entrance bay */}
        <rect x="620" y="348" width="60" height="46" rx="2" fill="#AEBDC9" />
        <rect x="634" y="348" width="16" height="46" fill="#9BADB9" opacity="0.35" />
        <rect x="656" y="348" width="16" height="46" fill="#9BADB9" opacity="0.35" />
        {/* Lab wing windows */}
        <rect x="762" y="230" width="24" height="30" rx="1" fill="#EAF2F8" opacity="0.8" />
        <rect x="762" y="272" width="24" height="30" rx="1" fill="#EAF2F8" opacity="0.8" />
        <rect x="762" y="314" width="24" height="30" rx="1" fill="#EAF2F8" opacity="0.8" />
        {/* Main block windows */}
        {rightWindows.map((w, i) => (
          <rect
            key={i}
            x={w.x}
            y={w.y}
            width="24"
            height="28"
            rx="1"
            fill="#EAF2F8"
            opacity="0.85"
          />
        ))}

        {/* ── Road markings ── */}
        <rect x="380" y="397" width="140" height="3" rx="1" fill="#B0C2CD" opacity="0.5" />
        {[400, 430, 460, 490].map((x) => (
          <rect key={x} x={x} y="400" width="20" height="3" rx="1" fill="#C8D8E2" opacity="0.6" />
        ))}
      </svg>
    </div>
  );
}
