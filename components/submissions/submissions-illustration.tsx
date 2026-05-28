"use client";

export function SubmissionsIllustration() {
  // Left building (factory): windows
  const leftWindows: Array<{ x: number; y: number }> = [];
  for (const fy of [132, 170, 208, 246, 284, 322]) {
    for (const fx of [76, 170]) {
      leftWindows.push({ x: fx, y: fy });
    }
  }

  // Right building (hospital): windows
  const rightWindows: Array<{ x: number; y: number }> = [];
  for (const fy of [148, 186, 224, 262]) {
    for (const rx of [666, 750, 834]) {
      rightWindows.push({ x: rx, y: fy });
    }
  }

  // Road dashes
  const roadDashes: number[] = [310, 355, 400, 445, 490, 535];

  return (
    <div className="overflow-hidden rounded-2xl dark:hidden">
      <svg
        viewBox="0 0 900 420"
        className="h-[260px] w-full sm:h-[380px]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground */}
        <rect x="0" y="370" width="900" height="50" fill="#C8D8E2" />

        {/* Road */}
        <rect x="240" y="330" width="420" height="42" fill="#9BAFBB" />
        {/* Road centre line dashes */}
        {roadDashes.map((x) => (
          <rect key={x} x={x} y="349" width="32" height="5" fill="#D6E4EA" rx="2" />
        ))}

        {/* Trees along road */}
        {[265, 285, 600, 620].map((x) => (
          <g key={x}>
            <rect x={x + 3} y="342" width="4" height="30" fill="#8BA8B5" />
            <ellipse cx={x + 5} cy="336" rx="9" ry="12" fill="#A8C4CF" />
          </g>
        ))}

        {/* Direction arrow on road */}
        <polygon points="450,338 470,345 450,352" fill="#B8CCDA" />

        {/* ── Left building: factory ── */}
        {/* Main body */}
        <rect x="30" y="80" width="220" height="292" rx="4" fill="#D6E4EA" />
        {/* Roof / parapet */}
        <rect x="22" y="72" width="236" height="16" rx="3" fill="#B8CCDA" />
        {/* Chimney stacks */}
        {[70, 120, 170].map((cx) => (
          <rect key={cx} x={cx} y="40" width="20" height="36" rx="3" fill="#B8CCDA" />
        ))}
        {/* Windows */}
        {leftWindows.map((w) => (
          <rect key={`${w.x}-${w.y}`} x={w.x} y={w.y} width="50" height="28" rx="3" fill="#EAF2F6" />
        ))}
        {/* Door */}
        <rect x="105" y="318" width="70" height="54" rx="3" fill="#B8CCDA" />
        <circle cx="165" cy="347" r="4" fill="#9BAFBB" />
        {/* Factory label text area */}
        <rect x="52" y="100" width="176" height="18" rx="2" fill="#C5D8E2" opacity="0.5" />

        {/* ── Right building: hospital ── */}
        {/* Main body */}
        <rect x="640" y="96" width="230" height="276" rx="4" fill="#D6E4EA" />
        {/* Columns */}
        {[660, 700, 780, 820].map((cx) => (
          <rect key={cx} x={cx} y="96" width="14" height="276" rx="3" fill="#C5D8E2" />
        ))}
        {/* Roof */}
        <rect x="630" y="86" width="250" height="18" rx="3" fill="#B8CCDA" />
        {/* Pediment triangle */}
        <polygon points="755,48 640,90 870,90" fill="#C5D8E2" />
        {/* Cross */}
        <rect x="741" y="56" width="28" height="9" rx="2" fill="white" />
        <rect x="751" y="46" width="9" height="28" rx="2" fill="white" />
        {/* Windows */}
        {rightWindows.map((w) => (
          <rect key={`${w.x}-${w.y}`} x={w.x} y={w.y} width="44" height="26" rx="3" fill="#EAF2F6" />
        ))}
        {/* Entrance */}
        <rect x="718" y="308" width="64" height="64" rx="3" fill="#B8CCDA" />
        {/* Entrance arch top */}
        <path d="M718 326 Q750 294 782 326" fill="#9BAFBB" />
        <circle cx="748" cy="342" r="4" fill="#9BAFBB" />

        {/* ── EMA badge ── */}
        <rect x="34" y="30" width="52" height="22" rx="11" fill="#FEF08A" />
        <text x="60" y="45" textAnchor="middle" fontSize="9" fontWeight="700" fill="#713F12">EMA</text>

        {/* ── FDA badge ── */}
        <rect x="814" y="30" width="50" height="22" rx="11" fill="#BFDBFE" />
        <text x="839" y="45" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1E3A8A">FDA</text>
      </svg>
    </div>
  );
}
