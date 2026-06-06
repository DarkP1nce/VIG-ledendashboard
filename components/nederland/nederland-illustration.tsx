export function NederlandIllustration() {
  return (
    <svg
      viewBox="0 0 900 480"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-[260px] w-full sm:h-[340px]"
      aria-hidden="true"
    >
      {/* Ground */}
      <rect x="0" y="436" width="900" height="44" fill="#C8D8E2" />
      <rect x="0" y="436" width="900" height="4" fill="#B0C2CD" />

      {/* ── MICROSCOPE (left) ────────────────────────────────────────── */}

      {/* Base */}
      <rect x="144" y="418" width="132" height="20" rx="7" fill="#C4D2DC" />
      <line x1="152" y1="425" x2="268" y2="425" stroke="#B0C2CD" strokeWidth="0.6" strokeOpacity="0.5" />
      <line x1="152" y1="431" x2="268" y2="431" stroke="#B0C2CD" strokeWidth="0.6" strokeOpacity="0.5" />

      {/* Main post */}
      <rect x="196" y="228" width="16" height="192" rx="4" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="0.8" />

      {/* Coarse focus knobs */}
      <ellipse cx="188" cy="272" rx="9" ry="17" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1" />
      <ellipse cx="215" cy="272" rx="9" ry="17" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1" />
      {/* Fine focus knobs */}
      <ellipse cx="188" cy="304" rx="6" ry="10" fill="#C4D2DC" stroke="#AEBDC9" strokeWidth="0.8" />
      <ellipse cx="215" cy="304" rx="6" ry="10" fill="#C4D2DC" stroke="#AEBDC9" strokeWidth="0.8" />

      {/* Arm (horizontal from post to eyepiece) */}
      <rect x="176" y="228" width="48" height="14" rx="4" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="0.8" />

      {/* Eyepiece tube — slightly angled */}
      <rect
        x="163" y="133" width="15" height="98"
        rx="5" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="0.8"
        transform="rotate(-8 170 182)"
      />
      {/* Eyepiece collar */}
      <rect
        x="156" y="128" width="28" height="13"
        rx="4" fill="#BBCAD5"
        transform="rotate(-8 170 134)"
      />
      {/* Eyepiece lens cap */}
      <ellipse
        cx="161" cy="120" rx="15" ry="9"
        fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1"
        transform="rotate(-8 161 120)"
      />

      {/* Stage platform */}
      <rect x="162" y="312" width="88" height="10" rx="3" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="0.8" />
      {/* Stage clips */}
      <rect x="163" y="306" width="20" height="8" rx="2" fill="#AEBDC9" />
      <rect x="230" y="306" width="20" height="8" rx="2" fill="#AEBDC9" />
      {/* Aperture */}
      <ellipse cx="206" cy="317" rx="12" ry="5" fill="#9BADB9" fillOpacity="0.4" />

      {/* Nosepiece */}
      <circle cx="204" cy="333" r="14" fill="#C8D4DD" stroke="#AEBDC9" strokeWidth="1" />
      <circle cx="204" cy="333" r="5" fill="#AEBDC9" />

      {/* Three objectives */}
      <rect x="200" y="347" width="8" height="34" rx="3" fill="#AEBDC9" />
      <ellipse cx="204" cy="383" rx="6" ry="4" fill="#9BADB9" />
      <rect
        x="185" y="343" width="7" height="26"
        rx="3" fill="#BBCAD5"
        transform="rotate(-22 188.5 356)"
      />
      <rect
        x="212" y="343" width="7" height="26"
        rx="3" fill="#BBCAD5"
        transform="rotate(22 215.5 356)"
      />

      {/* Condenser stem */}
      <rect x="200" y="365" width="8" height="53" rx="3" fill="#C4D2DC" />
      {/* Light cone */}
      <polygon points="200,365 208,365 213,320 195,320" fill="#EAF2F8" fillOpacity="0.38" />

      {/* Bushes */}
      <ellipse cx="112" cy="437" rx="28" ry="9" fill="#BBCAD5" />
      <ellipse cx="84" cy="437" rx="15" ry="6" fill="#AEBDC9" />
      <ellipse cx="312" cy="437" rx="22" ry="8" fill="#BBCAD5" />

      {/* ── CENTRE — molecule + flask + capsule ──────────────────────── */}

      {/* Atom: nucleus */}
      <circle cx="445" cy="218" r="13" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="2" />
      <circle cx="445" cy="218" r="5" fill="#BBCAD5" />
      {/* Electron orbits */}
      <ellipse cx="445" cy="218" rx="42" ry="15" fill="none" stroke="#C4D2DC" strokeWidth="1.5" strokeDasharray="5 3" />
      <ellipse cx="445" cy="218" rx="42" ry="15" fill="none" stroke="#C4D2DC" strokeWidth="1.5" strokeDasharray="5 3" transform="rotate(60 445 218)" />
      <ellipse cx="445" cy="218" rx="42" ry="15" fill="none" stroke="#C4D2DC" strokeWidth="1.5" strokeDasharray="5 3" transform="rotate(-60 445 218)" />

      {/* Bond lines */}
      <line x1="487" y1="218" x2="507" y2="208" stroke="#C4D2DC" strokeWidth="1.8" />
      <line x1="403" y1="218" x2="383" y2="228" stroke="#C4D2DC" strokeWidth="1.8" />
      <line x1="445" y1="256" x2="445" y2="275" stroke="#C4D2DC" strokeWidth="1.8" />
      <line x1="445" y1="180" x2="440" y2="164" stroke="#C4D2DC" strokeWidth="1.8" />

      {/* Satellite atoms */}
      <circle cx="512" cy="204" r="10" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1.5" />
      <circle cx="376" cy="231" r="10" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1.5" />
      <circle cx="445" cy="283" r="10" fill="#BBCAD5" stroke="#AEBDC9" strokeWidth="1.5" />
      <circle cx="437" cy="155" r="8" fill="#AEBDC9" stroke="#9BADB9" strokeWidth="1" />

      {/* Erlenmeyer flask */}
      <path d="M 422 338 L 417 338 L 390 418 L 468 418 L 441 338 Z" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="1.5" fillOpacity="0.85" />
      {/* Neck */}
      <rect x="422" y="318" width="19" height="24" rx="3" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="1.5" />
      {/* Stopper */}
      <rect x="417" y="311" width="29" height="10" rx="4" fill="#BBCAD5" />
      {/* Liquid */}
      <path d="M 394 402 L 464 402 L 464 418 L 390 418 Z" fill="#C8D8E2" fillOpacity="0.75" />
      {/* Graduation marks */}
      <line x1="396" y1="392" x2="411" y2="392" stroke="#AEBDC9" strokeWidth="1" strokeOpacity="0.7" />
      <line x1="393" y1="406" x2="408" y2="406" stroke="#AEBDC9" strokeWidth="1" strokeOpacity="0.7" />

      {/* Pill capsule */}
      <rect x="337" y="370" width="46" height="20" rx="10" fill="#BBCAD5" />
      <rect x="360" y="370" width="23" height="20" rx="10" fill="#E8A0B8" fillOpacity="0.72" />
      <line x1="360" y1="372" x2="360" y2="388" stroke="#AEBDC9" strokeWidth="1" strokeOpacity="0.6" />

      {/* Clinical clipboard */}
      <rect x="494" y="318" width="50" height="66" rx="4" fill="#EAF2F8" stroke="#C4D2DC" strokeWidth="1" />
      <rect x="507" y="312" width="24" height="10" rx="3" fill="#BBCAD5" />
      {/* Data lines */}
      <line x1="502" y1="336" x2="536" y2="336" stroke="#C4D2DC" strokeWidth="1" strokeOpacity="0.7" />
      <line x1="502" y1="347" x2="536" y2="347" stroke="#C4D2DC" strokeWidth="1" strokeOpacity="0.7" />
      <line x1="502" y1="358" x2="536" y2="358" stroke="#C4D2DC" strokeWidth="1" strokeOpacity="0.7" />
      <line x1="502" y1="369" x2="536" y2="369" stroke="#C4D2DC" strokeWidth="1" strokeOpacity="0.7" />
      {/* Checkboxes */}
      <rect x="502" y="330" width="6" height="6" rx="1" fill="#AEBDC9" />
      <rect x="502" y="341" width="6" height="6" rx="1" fill="#AEBDC9" />
      <rect x="502" y="352" width="6" height="6" rx="1" fill="#C4D2DC" />
      <rect x="502" y="363" width="6" height="6" rx="1" fill="#AEBDC9" />

      {/* ── RESEARCH INSTITUTE (right) ───────────────────────────────── */}

      {/* Main building body */}
      <rect x="575" y="218" width="264" height="218" rx="4" fill="#D6E1EA" stroke="#C4D2DC" strokeWidth="1" />
      {/* Roof band */}
      <rect x="575" y="218" width="264" height="10" rx="3" fill="#BBCAD5" />
      {/* Corner pilasters */}
      <rect x="575" y="218" width="10" height="218" fill="#BBCAD5" fillOpacity="0.38" />
      <rect x="829" y="218" width="10" height="218" fill="#BBCAD5" fillOpacity="0.38" />

      {/* Windows row 1 */}
      <rect x="592" y="242" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="643" y="242" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="694" y="242" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="745" y="242" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="796" y="242" width="30" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />

      {/* Windows row 2 */}
      <rect x="592" y="304" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="643" y="304" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="694" y="304" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="745" y="304" width="38" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="796" y="304" width="30" height="46" rx="5" fill="#EAF2F8" fillOpacity="0.95" />

      {/* Windows row 3 (flanking entrance) */}
      <rect x="592" y="366" width="38" height="44" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="796" y="366" width="30" height="44" rx="5" fill="#EAF2F8" fillOpacity="0.95" />
      <rect x="745" y="366" width="38" height="44" rx="5" fill="#EAF2F8" fillOpacity="0.95" />

      {/* Entrance canopy */}
      <rect x="638" y="358" width="104" height="9" rx="3" fill="#BBCAD5" />
      {/* Canopy columns */}
      <rect x="646" y="358" width="8" height="78" rx="2" fill="#BBCAD5" />
      <rect x="726" y="358" width="8" height="78" rx="2" fill="#BBCAD5" />
      {/* Entrance doors — left pair */}
      <rect x="657" y="378" width="30" height="58" rx="4" fill="#BBCAD5" />
      <rect x="659" y="380" width="12" height="54" rx="3" fill="#EAF2F8" fillOpacity="0.28" />
      <rect x="673" y="380" width="12" height="54" rx="3" fill="#EAF2F8" fillOpacity="0.28" />
      {/* Entrance doors — right pair */}
      <rect x="693" y="378" width="30" height="58" rx="4" fill="#BBCAD5" />
      <rect x="695" y="380" width="12" height="54" rx="3" fill="#EAF2F8" fillOpacity="0.28" />
      <rect x="709" y="380" width="12" height="54" rx="3" fill="#EAF2F8" fillOpacity="0.28" />

      {/* Medical cross on facade */}
      <rect x="697" y="230" width="10" height="30" rx="2" fill="#E8A0B8" fillOpacity="0.88" />
      <rect x="688" y="240" width="28" height="10" rx="2" fill="#E8A0B8" fillOpacity="0.88" />

      {/* Entrance steps */}
      <rect x="630" y="434" width="120" height="6" rx="2" fill="#BBCAD5" />
      <rect x="622" y="432" width="136" height="5" rx="2" fill="#AEBDC9" />

      {/* Bushes */}
      <ellipse cx="548" cy="437" rx="24" ry="8" fill="#BBCAD5" />
      <ellipse cx="524" cy="437" rx="14" ry="6" fill="#AEBDC9" />
      <ellipse cx="862" cy="437" rx="24" ry="8" fill="#BBCAD5" />
      <ellipse cx="882" cy="437" rx="12" ry="5" fill="#AEBDC9" />
    </svg>
  );
}
