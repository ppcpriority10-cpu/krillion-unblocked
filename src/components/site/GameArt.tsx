/* ============================================================
   GameArt — hand-crafted illustrated SVG thumbnails.
   Each scene is a layered painting: gradients, glows,
   silhouettes and the game's hero prop, drawn like the
   playdaily.org key art. Pure SVG — no image assets.
   ============================================================ */

export type GameArtKind =
  | "ocean"
  | "sky"
  | "meadow"
  | "space"
  | "studio"
  | "arcade"
  | "maze"
  | "street"
  | "tiles"
  | "rink"
  | "groups"
  | "music"
  | "balance"
  | "verdict"
  | "riddle"
  | "measure"
  | "crowd"
  | "sequence"
  | "logo";

/** Soft round cloud built from overlapping circles. */
function Cloud({
  x,
  y,
  s = 1,
  opacity = 0.9,
}: {
  x: number;
  y: number;
  s?: number;
  opacity?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <ellipse cx="0" cy="0" rx="46" ry="16" fill="#fff" />
      <circle cx="-20" cy="-8" r="17" fill="#fff" />
      <circle cx="4" cy="-14" r="21" fill="#fff" />
      <circle cx="26" cy="-6" r="14" fill="#fff" />
    </g>
  );
}

/** Simple bird glyph. */
function Bird({ x, y, s = 1, opacity = 0.85 }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <path
      d={`M${x - 9 * s} ${y} q ${4.5 * s} ${-6 * s} ${9 * s} 0 q ${4.5 * s} ${-6 * s} ${9 * s} 0`}
      fill="none"
      stroke="#fff"
      strokeWidth={2.4 * s}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
}

/** Fish silhouette with tail + fin. */
function Fish({
  x,
  y,
  s = 1,
  color,
  opacity = 1,
  flip = false,
}: {
  x: number;
  y: number;
  s?: number;
  color: string;
  opacity?: number;
  flip?: boolean;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}
      opacity={opacity}
    >
      <ellipse cx="0" cy="0" rx="26" ry="12" fill={color} />
      <path d="M22 0 L38 -11 L34 0 L38 11 Z" fill={color} />
      <path d="M-4 -11 Q2 -20 10 -12 Z" fill={color} />
      <circle cx="-14" cy="-3" r="2.2" fill="#fff" opacity={0.9} />
    </g>
  );
}

/* ============================================================
   1 — OCEAN (Krillion): sunlit dive into the deep
   ============================================================ */
function OceanArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="oc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#BFF0FB" />
          <stop offset="1" stopColor="#8FE0F4" />
        </linearGradient>
        <linearGradient id="oc-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3FC0E8" />
          <stop offset="0.35" stopColor="#1E8CC4" />
          <stop offset="0.7" stopColor="#0E5E92" />
          <stop offset="1" stopColor="#093B66" />
        </linearGradient>
        <radialGradient id="oc-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF9D8" />
          <stop offset="0.55" stopColor="#FFF3AE" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFF3AE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="oc-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0.1" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="oc-krill" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FF9BB6" />
          <stop offset="0.6" stopColor="#F4587E" />
          <stop offset="1" stopColor="#D63366" />
        </radialGradient>
        <linearGradient id="oc-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B3454" />
          <stop offset="1" stopColor="#071F38" />
        </linearGradient>
      </defs>

      {/* sky */}
      <rect width="800" height="185" fill="url(#oc-sky)" />
      <circle cx="640" cy="52" r="120" fill="url(#oc-sun)" />
      <circle cx="640" cy="52" r="26" fill="#FFF6C4" />
      <Cloud x={150} y={78} s={1} opacity={0.95} />
      <Cloud x={430} y={46} s={0.66} opacity={0.8} />
      <Bird x={300} y={120} s={1.1} opacity={0.7} />

      {/* sea */}
      <rect y="185" width="800" height="315" fill="url(#oc-sea)" />
      {/* waterline foam */}
      <rect y="181" width="800" height="9" fill="#fff" opacity="0.92" />
      <g fill="#fff" opacity="0.75">
        <circle cx="30" cy="183" r="5" /><circle cx="130" cy="184" r="7" />
        <circle cx="240" cy="182" r="5" /><circle cx="370" cy="184" r="8" />
        <circle cx="505" cy="183" r="5" /><circle cx="640" cy="184" r="7" />
        <circle cx="760" cy="182" r="5" />
      </g>

      {/* caustic rays */}
      <g>
        <path d="M120 190 L210 190 L330 500 L150 500 Z" fill="url(#oc-ray)" opacity="0.5" />
        <path d="M320 190 L400 190 L520 500 L380 500 Z" fill="url(#oc-ray)" opacity="0.4" />
        <path d="M540 190 L620 190 L740 500 L600 500 Z" fill="url(#oc-ray)" opacity="0.45" />
      </g>

      {/* canyon silhouettes */}
      <path d="M0 320 L0 500 L130 500 Q85 430 95 380 Q70 355 0 320 Z" fill="url(#oc-rock)" opacity="0.9" />
      <path d="M800 300 L800 500 L660 500 Q710 430 700 372 Q730 345 800 300 Z" fill="url(#oc-rock)" opacity="0.9" />

      {/* fish school */}
      <Fish x={150} y={300} s={0.9} color="#2FA9C9" opacity={0.85} />
      <Fish x={225} y={330} s={0.62} color="#2FA9C9" opacity={0.7} flip />
      <Fish x={620} y={310} s={0.75} color="#F5C242" opacity={0.9} flip />
      <Fish x={690} y={345} s={0.55} color="#F5C242" opacity={0.7} />
      <Fish x={520} y={400} s={0.6} color="#0C3C60" opacity={0.8} />

      {/* seaweed */}
      <g stroke="#12653F" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.95">
        <path d="M120 500 C114 452 132 432 122 392" />
        <path d="M146 500 C150 460 134 446 142 410" />
        <path d="M676 500 C670 456 690 442 678 402" />
      </g>

      {/* rising bubbles */}
      <g fill="none" stroke="#fff" opacity="0.65">
        <circle cx="250" cy="430" r="6" strokeWidth="2" />
        <circle cx="268" cy="382" r="4" strokeWidth="2" />
        <circle cx="430" cy="452" r="7" strokeWidth="2" />
        <circle cx="447" cy="402" r="4" strokeWidth="2" />
        <circle cx="575" cy="440" r="5" strokeWidth="2" />
      </g>

      {/* hero krill */}
      <g transform="translate(352 296) rotate(-8)">
        <ellipse cx="0" cy="0" rx="34" ry="24" fill="url(#oc-krill)" />
        <path d="M-30 -14 Q-46 -2 -30 12 Q-20 2 -30 -14Z" fill="#E2446B" />
        <circle cx="12" cy="-6" r="5.4" fill="#fff" />
        <circle cx="13.4" cy="-5.2" r="2.6" fill="#132638" />
        <path d="M-6 22 Q0 32 8 24 M8 22 Q14 30 20 22" stroke="#D63366" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      </g>

      {/* marine snow */}
      <g fill="#fff" opacity="0.5">
        <circle cx="90" cy="270" r="2.4" /><circle cx="200" cy="250" r="2" />
        <circle cx="330" cy="238" r="2.4" /><circle cx="470" cy="258" r="2" />
        <circle cx="600" cy="242" r="2.4" /><circle cx="720" cy="262" r="2" />
        <circle cx="160" cy="410" r="2" /><circle cx="710" cy="420" r="2.2" />
      </g>

      {/* deep vignette */}
      <linearGradient id="oc-vig" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.6" stopColor="#06243F" stopOpacity="0" />
        <stop offset="1" stopColor="#06243F" stopOpacity="0.55" />
      </linearGradient>
      <rect y="185" width="800" height="315" fill="url(#oc-vig)" />
    </svg>
  );
}

/* ============================================================
   2 — SKY (Noillirk): dawn ascent over the hills
   ============================================================ */
function SkyArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sk-dawn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1C5D9E" />
          <stop offset="0.4" stopColor="#4E97CE" />
          <stop offset="0.72" stopColor="#9FD0EC" />
          <stop offset="1" stopColor="#FBE3AE" />
        </linearGradient>
        <radialGradient id="sk-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF6C8" />
          <stop offset="0.5" stopColor="#FFD98A" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FFD98A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sk-hillA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FB0D8" />
          <stop offset="1" stopColor="#5E93BC" />
        </linearGradient>
        <linearGradient id="sk-hillB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4E86B0" />
          <stop offset="1" stopColor="#37688C" />
        </linearGradient>
        <radialGradient id="sk-balloon" cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#FF8FB5" />
          <stop offset="0.55" stopColor="#F4407A" />
          <stop offset="1" stopColor="#C42B5F" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#sk-dawn)" />
      {/* sun glow low */}
      <circle cx="392" cy="392" r="150" fill="url(#sk-sun)" />
      <circle cx="392" cy="392" r="34" fill="#FFF3B8" />

      {/* birds */}
      <Bird x={130} y={128} s={1.2} opacity={0.75} />
      <Bird x={185} y={150} s={0.9} opacity={0.6} />
      <Bird x={640} y={104} s={1} opacity={0.7} />

      {/* clouds */}
      <Cloud x={150} y={225} s={1.15} opacity={0.92} />
      <Cloud x={610} y={175} s={0.9} opacity={0.85} />
      <Cloud x={420} y={262} s={0.7} opacity={0.7} />
      <Cloud x={90} y={120} s={0.55} opacity={0.6} />
      <Cloud x={700} y={280} s={0.8} opacity={0.65} />

      {/* hero balloon */}
      <g transform="translate(560 170) rotate(6)">
        <path d="M0 -84 C52 -84 78 -46 62 6 C54 32 30 50 12 56 L-12 56 C-30 50 -54 32 -62 6 C-78 -46 -52 -84 0 -84 Z" fill="url(#sk-balloon)" />
        <path d="M0 -84 C-20 -60 -24 -10 -12 56 M0 -84 C20 -60 24 -10 12 56" stroke="#B02454" strokeWidth="3" fill="none" opacity="0.65" />
        <path d="M-38 -66 C-50 -34 -40 4 -22 40 M38 -66 C50 -34 40 4 22 40" stroke="#FFC1D6" strokeWidth="4" fill="none" opacity="0.8" />
        <path d="M-12 56 L-8 76 L8 76 L12 56 Z" fill="#8C4A2E" />
        <rect x="-11" y="76" width="22" height="16" rx="3" fill="#B96A42" />
        <path d="M-12 58 L-9 77 M12 58 L9 77" stroke="#7A3B22" strokeWidth="2.4" />
      </g>

      {/* far hills */}
      <path d="M0 372 Q120 320 260 366 Q400 410 520 360 Q660 312 800 368 L800 500 L0 500 Z" fill="url(#sk-hillA)" opacity="0.85" />
      {/* near hills */}
      <path d="M0 430 Q150 380 320 424 Q500 468 640 420 Q730 392 800 424 L800 500 L0 500 Z" fill="url(#sk-hillB)" />
      {/* tree silhouettes */}
      <g fill="#2C5B7C">
        <path d="M96 452 L96 430 M96 446 Q78 438 76 420 Q94 416 96 432 Q98 414 118 418 Q116 438 96 446" />
        <path d="M700 460 L700 438 M700 454 Q684 446 682 430 Q698 426 700 440 Q702 424 720 428 Q718 446 700 454" />
      </g>

      {/* altitude specks */}
      <g fill="#fff" opacity="0.6">
        <circle cx="240" cy="90" r="2.4" /><circle cx="330" cy="140" r="2" />
        <circle cx="480" cy="70" r="2.4" /><circle cx="700" cy="60" r="2" />
      </g>
    </svg>
  );
}

/* ============================================================
   3 — MEADOW (Word Hunt): letter tiles in a forest glade
   ============================================================ */
function MeadowArt() {
  const tiles: { x: number; y: number; r: number; ch: string }[] = [
    { x: 250, y: 200, r: -10, ch: "W" },
    { x: 385, y: 160, r: 7, ch: "O" },
    { x: 512, y: 214, r: -6, ch: "R" },
    { x: 640, y: 158, r: 12, ch: "D" },
    { x: 318, y: 300, r: 8, ch: "E" },
    { x: 452, y: 330, r: -9, ch: "K" },
    { x: 585, y: 300, r: 6, ch: "Q" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="mw-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0C4A2E" />
          <stop offset="0.45" stopColor="#187A4A" />
          <stop offset="1" stopColor="#0B3D26" />
        </linearGradient>
        <radialGradient id="mw-glow" cx="0.5" cy="0.2" r="0.75">
          <stop offset="0" stopColor="#BFF2A6" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#BFF2A6" stopOpacity="0.08" />
          <stop offset="1" stopColor="#BFF2A6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mw-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF7E0" />
          <stop offset="1" stopColor="#F5DF9E" />
        </linearGradient>
        <linearGradient id="mw-fern" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E8A50" />
          <stop offset="1" stopColor="#0A3320" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#mw-bg)" />
      <rect width="800" height="500" fill="url(#mw-glow)" />

      {/* canopy shadows top corners */}
      <path d="M0 0 L220 0 Q90 60 0 140 Z" fill="#06301C" opacity="0.55" />
      <path d="M800 0 L560 0 Q700 70 800 150 Z" fill="#06301C" opacity="0.55" />

      {/* ferns bottom */}
      <g stroke="url(#mw-fern)" strokeWidth="9" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M80 500 C74 448 96 430 86 386" />
        <path d="M108 500 C114 458 96 442 104 404" />
        <path d="M700 500 C694 448 716 434 706 392" />
        <path d="M726 500 C732 462 714 448 722 412" />
      </g>
      <path d="M0 470 Q120 440 260 466 Q420 494 560 462 Q700 434 800 468 L800 500 L0 500 Z" fill="#072B1A" />

      {/* floating letter tiles */}
      {tiles.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y}) rotate(${t.r})`}>
          <rect x="-40" y="-38" width="80" height="80" rx="18" fill="#8A5A16" opacity="0.35" transform="translate(4 9)" />
          <rect x="-40" y="-40" width="80" height="80" rx="18" fill="url(#mw-tile)" />
          <rect x="-40" y="-40" width="80" height="80" rx="18" fill="none" stroke="#E2B85C" strokeWidth="2.5" />
          <text
            x="0"
            y="6"
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="var(--font-serif), Georgia, serif"
            fontWeight="700"
            fontSize="46"
            fill="#5C3D0A"
          >
            {t.ch}
          </text>
          <rect x="-28" y="-32" width="34" height="12" rx="6" fill="#fff" opacity="0.55" />
        </g>
      ))}

      {/* drifting leaves */}
      <g fill="#35B36B" opacity="0.85">
        <path d="M170 120 q14 -12 30 -2 q-12 14 -30 2Z" />
        <path d="M620 380 q14 -12 30 -2 q-12 14 -30 2Z" opacity="0.7" />
        <path d="M120 340 q12 -10 26 -2 q-10 12 -26 2Z" opacity="0.6" />
      </g>
      {/* light motes */}
      <g fill="#EAFCD9" opacity="0.7">
        <circle cx="200" cy="90" r="3" /><circle cx="420" cy="70" r="2.4" />
        <circle cx="700" cy="110" r="3" /><circle cx="90" cy="250" r="2.4" />
        <circle cx="740" cy="260" r="2.4" />
      </g>
    </svg>
  );
}

/* ============================================================
   4 — SPACE (What's Your Guess?): cosmic estimation
   ============================================================ */
function SpaceArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#160A3E" />
          <stop offset="0.55" stopColor="#3A1E7E" />
          <stop offset="1" stopColor="#6D3FB8" />
        </linearGradient>
        <radialGradient id="sp-neb" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#B07CE8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#B07CE8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sp-planet" cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#C9A2F5" />
          <stop offset="0.55" stopColor="#8A5BD6" />
          <stop offset="1" stopColor="#4C2A8F" />
        </radialGradient>
        <radialGradient id="sp-moon" cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#F2EAFB" />
          <stop offset="1" stopColor="#A48BC8" />
        </radialGradient>
        <linearGradient id="sp-comet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#sp-bg)" />
      <ellipse cx="240" cy="160" rx="260" ry="180" fill="url(#sp-neb)" />
      <ellipse cx="620" cy="380" rx="240" ry="160" fill="url(#sp-neb)" opacity="0.7" />

      {/* stars */}
      <g fill="#fff">
        <circle cx="70" cy="70" r="2.6" /><circle cx="150" cy="130" r="1.8" />
        <circle cx="250" cy="60" r="2.2" /><circle cx="360" cy="110" r="1.6" />
        <circle cx="470" cy="55" r="2.4" /><circle cx="560" cy="120" r="1.8" />
        <circle cx="660" cy="70" r="2.2" /><circle cx="740" cy="140" r="1.6" />
        <circle cx="110" cy="330" r="2" /><circle cx="60" cy="430" r="2.4" />
        <circle cx="200" cy="430" r="1.8" /><circle cx="330" cy="380" r="2.2" />
        <circle cx="730" cy="300" r="2" /><circle cx="770" cy="430" r="2.2" />
      </g>
      {/* twinkles */}
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9">
        <path d="M420 160 v-18 M411 151 h18 M413.6 143.6 l12.8 14.8 M426.4 143.6 l-12.8 14.8" transform="translate(0 9)" />
        <path d="M560 230 v-12 M554 224 h12" />
        <path d="M180 210 v-12 M174 204 h12" />
      </g>

      {/* comet */}
      <g transform="translate(250 260) rotate(-18)">
        <path d="M-120 0 L0 -5 L0 5 Z" fill="url(#sp-comet)" />
        <circle cx="4" cy="0" r="6" fill="#fff" />
      </g>

      {/* ringed planet hero */}
      <g transform="translate(590 300)">
        <circle r="92" fill="url(#sp-planet)" />
        <ellipse cx="-20" cy="-30" rx="26" ry="14" fill="#B892E8" opacity="0.55" />
        <ellipse cx="18" cy="22" rx="34" ry="16" fill="#6A44B0" opacity="0.6" />
        <g transform="rotate(-16)">
          <ellipse rx="150" ry="30" fill="none" stroke="#E5D3FA" strokeWidth="9" opacity="0.85" />
          <ellipse rx="150" ry="30" fill="none" stroke="#8A63C9" strokeWidth="9" opacity="0.35" transform="translate(0 5)" />
          <ellipse rx="118" ry="22" fill="none" stroke="#E5D3FA" strokeWidth="4" opacity="0.5" />
        </g>
      </g>

      {/* small moon */}
      <g transform="translate(180 400)">
        <circle r="34" fill="url(#sp-moon)" />
        <circle cx="-8" cy="-6" r="6" fill="#8E76B5" opacity="0.6" />
        <circle cx="10" cy="8" r="4.4" fill="#8E76B5" opacity="0.55" />
        <circle cx="-2" cy="16" r="3" fill="#8E76B5" opacity="0.5" />
      </g>

      {/* floating estimation marks */}
      <g fontFamily="var(--font-game-mono), monospace" fontWeight="700" fill="#E7DBFF">
        <text x="70" y="210" fontSize="34" opacity="0.9">42</text>
        <text x="330" y="330" fontSize="26" opacity="0.7">1,000?</text>
        <text x="420" y="70" fontSize="30" opacity="0.85">?</text>
      </g>
    </svg>
  );
}

/* ============================================================
   5 — STUDIO (Colour Memory): the colour lab
   ============================================================ */
function StudioArt() {
  const dabs: { cx: number; cy: number; r: number; c: string }[] = [
    { cx: 200, cy: 180, r: 64, c: "#F4407A" },
    { cx: 400, cy: 130, r: 46, c: "#22D3EE" },
    { cx: 580, cy: 200, r: 58, c: "#FFC250" },
    { cx: 300, cy: 330, r: 50, c: "#4ADE80" },
    { cx: 520, cy: 360, r: 62, c: "#8B5CF6" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="st-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#191423" />
          <stop offset="0.55" stopColor="#26203A" />
          <stop offset="1" stopColor="#151020" />
        </linearGradient>
        <radialGradient id="st-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.34" />
          <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
        </radialGradient>
        <filter id="st-blur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <linearGradient id="st-swatch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A334F" />
          <stop offset="1" stopColor="#241F33" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#st-bg)" />
      <ellipse cx="400" cy="180" rx="380" ry="240" fill="url(#st-lamp)" />

      {/* faint studio grid */}
      <g stroke="#8B5CF6" opacity="0.08">
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`v${i}`} x1={80 * (i + 1)} y1="0" x2={80 * (i + 1)} y2="500" />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <line key={`h${i}`} x1="0" y1={80 * (i + 1)} x2="800" y2={80 * (i + 1)} />
        ))}
      </g>

      {/* glowing colour dabs */}
      {dabs.map((d, i) => (
        <g key={i}>
          <circle cx={d.cx} cy={d.cy} r={d.r} fill={d.c} opacity="0.4" filter="url(#st-blur)" />
          <circle cx={d.cx} cy={d.cy} r={d.r * 0.62} fill={d.c} />
          <circle cx={d.cx - d.r * 0.18} cy={d.cy - d.r * 0.2} r={d.r * 0.2} fill="#fff" opacity="0.75" />
        </g>
      ))}

      {/* fanned swatch cards */}
      <g transform="translate(398 286)">
        {[-24, -8, 8, 24].map((r, i) => (
          <g key={i} transform={`rotate(${r}) translate(0 ${Math.abs(r) * 0.6})`}>
            <rect x="-26" y="-64" width="52" height="128" rx="10" fill="url(#st-swatch)" stroke="#4A4166" strokeWidth="2" />
            <rect x="-18" y="-54" width="36" height="64" rx="6" fill={["#F4407A", "#22D3EE", "#FFC250", "#4ADE80"][i]} />
            <rect x="-18" y="18" width="36" height="8" rx="4" fill="#6A5E8E" opacity="0.8" />
            <rect x="-12" y="32" width="24" height="6" rx="3" fill="#6A5E8E" opacity="0.5" />
          </g>
        ))}
      </g>

      {/* sparkles */}
      <g fill="#fff" opacity="0.85">
        <path d="M120 90 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M680 100 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
        <path d="M640 430 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   5b — LOGO (Color Logo): an abstract mark, one part wrong
   ============================================================ */
/**
 * Color Logo's own scene: a generic abstract mark built from three
 * geometric shapes — circle, triangle, rounded square — with one part
 * coloured wrong (dashed ring + "?" badge), an eyedropper and three
 * RGB slider bars. No brand marks, no recognisable logos: every shape
 * is invented for this scene.
 */
function LogoArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B1035" />
          <stop offset="0.6" stopColor="#2A1650" />
          <stop offset="1" stopColor="#160B2B" />
        </linearGradient>
        <radialGradient id="lg-glow" cx="0.5" cy="0.42" r="0.55">
          <stop offset="0" stopColor="#7DE9F7" stopOpacity="0.28" />
          <stop offset="1" stopColor="#7DE9F7" stopOpacity="0" />
        </radialGradient>
        <filter id="lg-blur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>

      <rect width="800" height="500" fill="url(#lg-bg)" />
      <ellipse cx="400" cy="200" rx="360" ry="220" fill="url(#lg-glow)" />

      {/* the abstract mark: circle, triangle, rounded square */}
      <g transform="translate(400 195)">
        {/* circle, top left — correct */}
        <circle cx="-95" cy="-58" r="72" fill="#22D3EE" opacity="0.92" />
        <circle cx="-118" cy="-80" r="20" fill="#fff" opacity="0.35" />
        {/* triangle, top right — correct */}
        <path d="M30 -130 L138 -10 L30 42 Z" fill="#F5C242" opacity="0.95" />
        <path d="M52 -108 L96 -52 L52 -36 Z" fill="#fff" opacity="0.3" />
        {/* rounded square, bottom — the WRONG part */}
        <rect x="-58" y="18" width="132" height="132" rx="26" fill="#FF2E63" />
        <rect x="-44" y="32" width="104" height="104" rx="18" fill="none" stroke="#fff" strokeWidth="3" opacity="0.55" />
        {/* dashed ring + "?" flagging the wrong part */}
        <circle cx="74" cy="84" r="86" fill="none" stroke="#FFC250" strokeWidth="4" strokeDasharray="12 10" opacity="0.95" />
        <g transform="translate(128 148)">
          <circle r="26" fill="#FFC250" />
          <text x="0" y="9" textAnchor="middle" fontSize="30" fontWeight="800" fill="#160B2B" fontFamily="sans-serif">?</text>
        </g>
      </g>

      {/* eyedropper, lower right */}
      <g transform="translate(618 318) rotate(38)" opacity="0.95">
        <rect x="-9" y="-72" width="18" height="92" rx="9" fill="#E8E4F5" />
        <rect x="-9" y="-72" width="18" height="26" rx="9" fill="#9D174D" />
        <path d="M-7 20 L0 58 L7 20 Z" fill="#C9C2DE" />
        <circle cx="0" cy="-86" r="12" fill="#22D3EE" />
      </g>

      {/* RGB slider bars — the game's mechanic */}
      <g transform="translate(150 420)">
        {[
          { y: 0, c: "#FF5A5A", x: 96 },
          { y: 26, c: "#4ADE80", x: 210 },
          { y: 52, c: "#38BDF8", x: 150 },
        ].map((s) => (
          <g key={s.y}>
            <rect x="0" y={s.y} width="500" height="10" rx="5" fill="#fff" opacity="0.18" />
            <rect x="0" y={s.y} width={s.x} height="10" rx="5" fill={s.c} />
            <circle cx={s.x} cy={s.y + 5} r="11" fill="#fff" stroke={s.c} strokeWidth="3" />
          </g>
        ))}
      </g>

      {/* sparkles */}
      <g fill="#fff" opacity="0.85">
        <path d="M110 84 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M690 96 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
        <path d="M96 400 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   6 — ARCADE (Sequence): neon pad arena
   ============================================================ */
function ArcadeArt() {
  const pads = [
    { x: 305, y: 210, c: "#4E9BE8", g: "#7CC0FF" },
    { x: 495, y: 210, c: "#58B04C", g: "#8FE384" },
    { x: 305, y: 385, c: "#F4407A", g: "#FF8FB5" },
    { x: 495, y: 385, c: "#FFC250", g: "#FFE09A" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ar-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1120" />
          <stop offset="0.6" stopColor="#131F3A" />
          <stop offset="1" stopColor="#080D19" />
        </linearGradient>
        <radialGradient id="ar-glow" cx="0.5" cy="0.42" r="0.6">
          <stop offset="0" stopColor="#F43F5E" stopOpacity="0.16" />
          <stop offset="1" stopColor="#F43F5E" stopOpacity="0" />
        </radialGradient>
        <filter id="ar-blur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      <rect width="800" height="500" fill="url(#ar-bg)" />
      <rect width="800" height="500" fill="url(#ar-glow)" />

      {/* perspective floor grid — lines fan out from a vanishing point */}
      <g stroke="#3B82F6" opacity="0.22">
        {Array.from({ length: 11 }, (_, i) => {
          const off = (i - 5) * 90; // -450..450
          return (
            <line
              key={`v${i}`}
              x1={400 + off * 0.22}
              y1="410"
              x2={400 + off * 1.15}
              y2="500"
              strokeWidth="1.6"
            />
          );
        })}
        {[412, 430, 454, 486].map((y, i) => (
          <line key={`h${i}`} x1="0" y1={y} x2="800" y2={y} strokeWidth="1.6" opacity={0.5 + i * 0.16} />
        ))}
      </g>
      {/* horizon line */}
      <line x1="0" y1="410" x2="800" y2="410" stroke="#3B82F6" strokeWidth="2" opacity="0.35" />

      {/* scanline sheen */}
      <g opacity="0.05">
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x="0" y={i * 50} width="800" height="14" fill="#fff" />
        ))}
      </g>

      {/* neon pads */}
      {pads.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="74" fill={p.c} opacity="0.3" filter="url(#ar-blur)" />
          <rect x={p.x - 52} y={p.y - 52} width="104" height="104" rx="24" fill={p.c} />
          <rect x={p.x - 52} y={p.y - 52} width="104" height="104" rx="24" fill="none" stroke={p.g} strokeWidth="3" opacity="0.9" />
          <rect x={p.x - 40} y={p.y - 44} width="44" height="16" rx="8" fill="#fff" opacity="0.4" />
          <text
            x={p.x}
            y={p.y + 4}
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="var(--font-game-mono), monospace"
            fontWeight="700"
            fontSize="34"
            fill="#fff"
            opacity="0.92"
          >
            {i + 1}
          </text>
        </g>
      ))}

      {/* connecting current lines */}
      <g stroke="#7CC0FF" strokeWidth="2.4" opacity="0.5" strokeDasharray="10 8" fill="none">
        <path d="M357 210 L443 210" />
        <path d="M305 262 L305 333" />
        <path d="M495 262 L495 333" />
      </g>

      {/* starfield */}
      <g fill="#fff" opacity="0.7">
        <circle cx="90" cy="70" r="2.2" /><circle cx="220" cy="120" r="1.8" />
        <circle cx="620" cy="80" r="2.2" /><circle cx="720" cy="150" r="1.8" />
        <circle cx="90" cy="330" r="1.8" /><circle cx="730" cy="300" r="2.2" />
      </g>
    </svg>
  );
}

/* ============================================================
   7 — MAZE (Coin Maze): hedge maze with sun coins
   ============================================================ */
function MazeArt() {
  const coins: { x: number; y: number; r: number }[] = [
    { x: 200, y: 170, r: 17 },
    { x: 640, y: 170, r: 17 },
    { x: 200, y: 330, r: 17 },
    { x: 490, y: 372, r: 17 },
    { x: 630, y: 330, r: 17 },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="mz-lawn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3FAE6B" />
          <stop offset="1" stopColor="#1E7A46" />
        </linearGradient>
        <radialGradient id="mz-glow" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#BFF2A6" stopOpacity="0.4" />
          <stop offset="1" stopColor="#BFF2A6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mz-coin" cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset="0.55" stopColor="#F5C242" />
          <stop offset="1" stopColor="#C98A12" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#mz-lawn)" />
      <rect width="800" height="500" fill="url(#mz-glow)" />

      {/* hedge walls */}
      <g stroke="#0A3320" strokeWidth="30" strokeLinecap="round" fill="none">
        <path d="M100 90 H700" />
        <path d="M100 90 V410" />
        <path d="M700 90 V410" />
        <path d="M100 410 H700" />
        <path d="M100 250 H420" />
        <path d="M420 250 V410" />
        <path d="M560 90 V250" />
        <path d="M420 330 H560" />
      </g>
      {/* hedge highlights */}
      <g stroke="#2E9E5B" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.8">
        <path d="M100 78 H700" />
        <path d="M88 90 V410" />
        <path d="M712 90 V410" />
      </g>

      {/* hero coin */}
      <g transform="translate(400 170)">
        <circle r="46" fill="#F5C242" opacity="0.35" />
        <circle r="34" fill="url(#mz-coin)" />
        <circle r="26" fill="none" stroke="#B8860B" strokeWidth="2.5" opacity="0.7" />
        <path d="M0 -16 L5 -5 L17 -5 L7 3 L10 15 L0 8 L-10 15 L-7 3 L-17 -5 L-5 -5 Z" fill="#FFF3C4" />
      </g>

      {/* small coins */}
      {coins.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y})`}>
          <circle r={c.r} fill="url(#mz-coin)" />
          <circle r={c.r * 0.68} fill="none" stroke="#B8860B" strokeWidth="2" opacity="0.7" />
          <circle cx={-c.r * 0.3} cy={-c.r * 0.32} r={c.r * 0.18} fill="#fff" opacity="0.8" />
        </g>
      ))}

      {/* drifting leaves */}
      <g fill="#7ED491" opacity="0.8">
        <path d="M150 450 q14 -12 30 -2 q-12 14 -30 2Z" />
        <path d="M660 60 q14 -12 30 -2 q-12 14 -30 2Z" opacity="0.7" />
      </g>
    </svg>
  );
}

/* ============================================================
   8 — STREET (Traffic Jam): dusk jam, red car at the exit
   ============================================================ */
function StreetArt() {
  const queued = [
    { x: 170, y: 400, c: "#3B82F6" },
    { x: 320, y: 400, c: "#F59E0B" },
    { x: 465, y: 400, c: "#8B5CF6" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="tr-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B1F5E" />
          <stop offset="0.55" stopColor="#B4436B" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <radialGradient id="tr-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF3B8" />
          <stop offset="0.55" stopColor="#FFD98A" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFD98A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#tr-dusk)" />
      <circle cx="400" cy="300" r="130" fill="url(#tr-sun)" />
      <circle cx="400" cy="300" r="30" fill="#FFF3B8" />

      {/* skyline silhouettes */}
      <g fill="#241640">
        <rect x="30" y="180" width="70" height="150" />
        <rect x="112" y="220" width="55" height="110" />
        <rect x="640" y="200" width="60" height="130" />
        <rect x="712" y="240" width="58" height="90" />
      </g>
      <g fill="#FDE68A" opacity="0.85">
        <rect x="48" y="200" width="10" height="12" /><rect x="72" y="230" width="10" height="12" />
        <rect x="128" y="240" width="9" height="11" /><rect x="656" y="220" width="10" height="12" />
        <rect x="728" y="260" width="9" height="11" />
      </g>

      {/* road */}
      <rect y="330" width="800" height="170" fill="#1F2937" />
      <rect y="330" width="800" height="6" fill="#F8FAFC" opacity="0.85" />
      <g fill="#FDE68A">
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={40 + i * 80} y="408" width="42" height="8" rx="4" />
        ))}
      </g>

      {/* queued cars */}
      {queued.map((car, i) => (
        <g key={i} transform={`translate(${car.x} ${car.y})`}>
          <rect x="-55" y="-20" width="110" height="32" rx="11" fill={car.c} />
          <rect x="-32" y="-36" width="64" height="22" rx="8" fill={car.c} />
          <rect x="-26" y="-32" width="52" height="14" rx="5" fill="#fff" opacity="0.4" />
          <circle cx="-32" cy="14" r="12" fill="#111827" />
          <circle cx="32" cy="14" r="12" fill="#111827" />
          <circle cx="-32" cy="14" r="5" fill="#9CA3AF" />
          <circle cx="32" cy="14" r="5" fill="#9CA3AF" />
        </g>
      ))}

      {/* red car at the exit */}
      <g transform="translate(620 400) scale(1.12)">
        <circle r="72" fill="#EF4444" opacity="0.25" />
        <rect x="-55" y="-20" width="110" height="32" rx="11" fill="#DC2626" />
        <rect x="-32" y="-36" width="64" height="22" rx="8" fill="#DC2626" />
        <rect x="-26" y="-32" width="52" height="14" rx="5" fill="#fff" opacity="0.45" />
        <circle cx="-32" cy="14" r="12" fill="#111827" />
        <circle cx="32" cy="14" r="12" fill="#111827" />
        <circle cx="-32" cy="14" r="5" fill="#9CA3AF" />
        <circle cx="32" cy="14" r="5" fill="#9CA3AF" />
      </g>

      {/* exit arrow */}
      <g stroke="#4ADE80" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M640 300 H716" />
        <path d="M694 282 L720 300 L694 318" />
      </g>

      {/* streetlights */}
      <g stroke="#1F2937" strokeWidth="5" strokeLinecap="round">
        <path d="M90 330 V240" />
        <path d="M710 330 V240" />
      </g>
      <g fill="#FFF3B8">
        <circle cx="90" cy="234" r="9" />
        <circle cx="710" cy="234" r="9" />
      </g>
      <g fill="#FFF3B8" opacity="0.25">
        <circle cx="90" cy="234" r="22" />
        <circle cx="710" cy="234" r="22" />
      </g>
    </svg>
  );
}

/* ============================================================
   9 — TILES (Tile Fit): coloured blocks on the board
   ============================================================ */
function TilesArt() {
  const cell = 34;
  const blocks: { x: number; y: number; cells: [number, number][]; c: string }[] = [
    { x: 180, y: 130, cells: [[0, 0], [1, 0], [0, 1], [0, 2]], c: "#F4407A" },
    { x: 400, y: 120, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], c: "#22D3EE" },
    { x: 560, y: 250, cells: [[0, 0], [1, 0], [2, 0]], c: "#FFC250" },
    { x: 250, y: 300, cells: [[1, 0], [0, 1], [1, 1], [2, 1]], c: "#4ADE80" },
    { x: 470, y: 330, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], c: "#8B5CF6" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ti-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1B4E" />
          <stop offset="1" stopColor="#120A2E" />
        </linearGradient>
        <radialGradient id="ti-glow" cx="0.5" cy="0.4" r="0.65">
          <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.3" />
          <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#ti-bg)" />
      <rect width="800" height="500" fill="url(#ti-glow)" />

      {/* board panel */}
      <rect x="130" y="80" width="540" height="340" rx="24" fill="#1E1440" stroke="#4A4166" strokeWidth="2" />
      {/* faint board grid */}
      <g stroke="#8B5CF6" opacity="0.12">
        {Array.from({ length: 15 }, (_, i) => (
          <line key={`v${i}`} x1={164 + i * cell} y1="80" x2={164 + i * cell} y2="420" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`h${i}`} x1="130" y1={114 + i * cell} x2="670" y2={114 + i * cell} />
        ))}
      </g>

      {/* coloured blocks */}
      {blocks.map((b, i) => (
        <g key={i}>
          {b.cells.map(([dx, dy], j) => (
            <g key={j}>
              <rect
                x={b.x + dx * cell + 2}
                y={b.y + dy * cell + 2}
                width={cell - 4}
                height={cell - 4}
                rx="8"
                fill={b.c}
              />
              <rect
                x={b.x + dx * cell + 6}
                y={b.y + dy * cell + 5}
                width="12"
                height="6"
                rx="3"
                fill="#fff"
                opacity="0.45"
              />
            </g>
          ))}
        </g>
      ))}

      {/* the grey block — one menace, bottom right of the board */}
      <g transform="translate(600 340)">
        <rect x="0" y="0" width="64" height="64" rx="10" fill="#4B5563" stroke="#9CA3AF" strokeWidth="2" />
        <rect x="8" y="8" width="20" height="8" rx="4" fill="#fff" opacity="0.3" />
        <path d="M18 40 l8 8 14 -16" stroke="#E5E7EB" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* sparkles */}
      <g fill="#fff" opacity="0.85">
        <path d="M110 90 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M700 110 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
        <path d="M690 440 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   10 — RINK (Air Hockey): the table, mallets and puck
   ============================================================ */
function RinkArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="rk-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1120" />
          <stop offset="1" stopColor="#131F3A" />
        </linearGradient>
        <radialGradient id="rk-glow" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#3B82F6" stopOpacity="0.28" />
          <stop offset="1" stopColor="#3B82F6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rk-ice" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E0F2FE" />
          <stop offset="1" stopColor="#93C5FD" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#rk-bg)" />
      <rect width="800" height="500" fill="url(#rk-glow)" />

      {/* table */}
      <rect x="90" y="90" width="620" height="320" rx="44" fill="url(#rk-ice)" />
      <rect x="90" y="90" width="620" height="320" rx="44" fill="none" stroke="#60A5FA" strokeWidth="3" opacity="0.7" />
      {/* centre line + circle */}
      <line x1="400" y1="96" x2="400" y2="404" stroke="#3B82F6" strokeWidth="4" opacity="0.55" />
      <circle cx="400" cy="250" r="58" fill="none" stroke="#3B82F6" strokeWidth="4" opacity="0.55" />
      {/* goals */}
      <rect x="90" y="210" width="10" height="80" rx="5" fill="#1E3A8A" />
      <rect x="700" y="210" width="10" height="80" rx="5" fill="#7F1D1D" />

      {/* speed streaks */}
      <g stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7">
        <path d="M330 250 H372" />
        <path d="M428 250 H470" />
      </g>

      {/* red mallet */}
      <g transform="translate(250 250)">
        <circle r="40" fill="#DC2626" />
        <circle r="40" fill="none" stroke="#FCA5A5" strokeWidth="3" opacity="0.8" />
        <circle r="16" fill="#7F1D1D" />
        <circle cx="-12" cy="-12" r="8" fill="#fff" opacity="0.35" />
      </g>
      {/* blue mallet */}
      <g transform="translate(560 250)">
        <circle r="40" fill="#2563EB" />
        <circle r="40" fill="none" stroke="#93C5FD" strokeWidth="3" opacity="0.8" />
        <circle r="16" fill="#1E3A8A" />
        <circle cx="-12" cy="-12" r="8" fill="#fff" opacity="0.35" />
      </g>

      {/* puck */}
      <g transform="translate(405 250)">
        <circle r="19" fill="#111827" />
        <circle r="19" fill="none" stroke="#fff" strokeWidth="2" opacity="0.5" />
        <circle cx="-6" cy="-6" r="4" fill="#fff" opacity="0.7" />
      </g>

      {/* starfield */}
      <g fill="#fff" opacity="0.7">
        <circle cx="90" cy="60" r="2.2" /><circle cx="220" cy="50" r="1.8" />
        <circle cx="620" cy="55" r="2.2" /><circle cx="720" cy="70" r="1.8" />
        <circle cx="120" cy="460" r="1.8" /><circle cx="700" cy="450" r="2.2" />
      </g>
    </svg>
  );
}

/* ============================================================
   11 — GROUPS (Group Up): sixteen tiles, four hidden links
   ============================================================ */
function GroupsArt() {
  const rows: { c: string; letters: string[] }[] = [
    { c: "#F59E0B", letters: ["W", "O", "R", "D"] },
    { c: "#14B8A6", letters: ["P", "L", "A", "Y"] },
    { c: "#F43F5E", letters: ["L", "I", "N", "K"] },
    { c: "#8B5CF6", letters: ["S", "O", "R", "T"] },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="gr-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B2340" />
          <stop offset="1" stopColor="#0F172A" />
        </linearGradient>
        <radialGradient id="gr-glow" cx="0.5" cy="0.45" r="0.65">
          <stop offset="0" stopColor="#F5C242" stopOpacity="0.18" />
          <stop offset="1" stopColor="#F5C242" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#gr-bg)" />
      <rect width="800" height="500" fill="url(#gr-glow)" />

      {/* 4×4 tile grid — one colour per row, one hidden link */}
      {rows.map((row, ri) => (
        <g key={ri}>
          {row.letters.map((ch, ci) => {
            const x = 227 + ci * 90;
            const y = 96 + ri * 90;
            return (
              <g key={ci} transform={`translate(${x} ${y})`}>
                <rect x="0" y="5" width="76" height="76" rx="16" fill="#000" opacity="0.3" />
                <rect x="0" y="0" width="76" height="76" rx="16" fill={row.c} />
                <rect x="0" y="0" width="76" height="76" rx="16" fill="none" stroke="#fff" strokeWidth="2" opacity="0.35" />
                <rect x="8" y="6" width="26" height="10" rx="5" fill="#fff" opacity="0.4" />
                <text
                  x="38"
                  y="42"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontFamily="var(--font-serif), Georgia, serif"
                  fontWeight="700"
                  fontSize="38"
                  fill="#fff"
                >
                  {ch}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      {/* sparkles */}
      <g fill="#fff" opacity="0.8">
        <path d="M110 80 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M700 90 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
        <path d="M690 430 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   12 — MUSIC (Songless): vinyl under the spotlight
   ============================================================ */
function MusicArt() {
  const bars = [34, 58, 44, 78, 62, 92, 50, 84, 40, 70, 48, 88, 56, 66];
  const notes: { x: number; y: number; s: number; c: string; ch: string; o: number }[] = [
    { x: 150, y: 150, s: 56, c: "#F5C242", ch: "♪", o: 0.95 },
    { x: 660, y: 130, s: 64, c: "#22D3EE", ch: "♫", o: 0.9 },
    { x: 210, y: 330, s: 44, c: "#F4407A", ch: "♫", o: 0.85 },
    { x: 640, y: 340, s: 48, c: "#F5C242", ch: "♪", o: 0.85 },
    { x: 400, y: 80, s: 40, c: "#fff", ch: "♪", o: 0.7 },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="mu-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A0A4A" />
          <stop offset="1" stopColor="#12051F" />
        </linearGradient>
        <radialGradient id="mu-spot" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F4407A" stopOpacity="0.3" />
          <stop offset="1" stopColor="#F4407A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#mu-bg)" />
      {/* spotlight cone */}
      <path d="M340 0 L460 0 L560 420 L240 420 Z" fill="#fff" opacity="0.05" />
      <ellipse cx="400" cy="250" rx="240" ry="190" fill="url(#mu-spot)" />

      {/* vinyl hero */}
      <g transform="translate(400 250)">
        <circle r="128" fill="#0F0F0F" />
        <circle r="128" fill="none" stroke="#333" strokeWidth="2" opacity="0.8" />
        <circle r="104" fill="none" stroke="#262626" strokeWidth="2" />
        <circle r="88" fill="none" stroke="#262626" strokeWidth="2" />
        <circle r="72" fill="none" stroke="#262626" strokeWidth="2" />
        <circle r="56" fill="none" stroke="#262626" strokeWidth="2" />
        <circle r="38" fill="#F4407A" />
        <circle r="38" fill="none" stroke="#FF8FB5" strokeWidth="2" opacity="0.7" />
        <circle r="9" fill="#12051F" />
        <circle r="9" fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.6" />
        {/* light sheen */}
        <path d="M-90 -60 Q-40 -110 30 -95" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.18" />
      </g>

      {/* floating notes */}
      {notes.map((n, i) => (
        <text
          key={i}
          x={n.x}
          y={n.y}
          textAnchor="middle"
          fontFamily="var(--font-game-mono), monospace"
          fontWeight="700"
          fontSize={n.s}
          fill={n.c}
          opacity={n.o}
        >
          {n.ch}
        </text>
      ))}

      {/* sound-wave bars */}
      <g>
        {bars.map((h, i) => (
          <rect
            key={i}
            x={90 + i * 46}
            y={452 - h}
            width="22"
            height={h}
            rx="11"
            fill={i % 2 === 0 ? "#8B5CF6" : "#F4407A"}
            opacity="0.85"
          />
        ))}
      </g>

      {/* sparkles */}
      <g fill="#fff" opacity="0.85">
        <path d="M120 90 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M690 100 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   13 — BALANCE (Tipping Point): the scale tips
   ============================================================ */
function BalanceArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ba-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
        <radialGradient id="ba-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF9D8" />
          <stop offset="0.55" stopColor="#FFF3AE" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FFF3AE" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#ba-bg)" />
      <circle cx="140" cy="90" r="110" fill="url(#ba-sun)" />
      <circle cx="140" cy="90" r="26" fill="#FFF6C4" />
      <Bird x={620} y={100} s={1.1} opacity={0.7} />
      <Bird x={680} y={130} s={0.85} opacity={0.55} />

      {/* ground shadow */}
      <ellipse cx="400" cy="436" rx="230" ry="20" fill="#7C2D12" opacity="0.25" />

      {/* pillar + base */}
      <rect x="394" y="252" width="12" height="160" fill="#7C4A1E" />
      <rect x="348" y="406" width="104" height="18" rx="9" fill="#7C4A1E" />
      {/* fulcrum */}
      <path d="M400 206 L374 254 L426 254 Z" fill="#92400E" />
      <circle cx="400" cy="240" r="8" fill="#451A03" />

      {/* tilted beam */}
      <g transform="rotate(-8 400 240)">
        <rect x="250" y="235" width="300" height="10" rx="5" fill="#92400E" />
      </g>

      {/* left pan — tipped low, carrying the ball */}
      <g stroke="#92400E" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M251 261 L228 316" />
        <path d="M251 261 L274 316" />
      </g>
      <path d="M226 316 a26 16 0 0 0 52 0 Z" fill="#B45309" />
      <circle cx="251" cy="300" r="17" fill="#DC2626" />
      <circle cx="245" cy="294" r="5" fill="#fff" opacity="0.6" />

      {/* right pan — tipped high, empty */}
      <g stroke="#92400E" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M549 219 L526 274" />
        <path d="M549 219 L572 274" />
      </g>
      <path d="M524 274 a26 16 0 0 0 52 0 Z" fill="#B45309" />

      {/* drifting motes */}
      <g fill="#FFF7E0" opacity="0.8">
        <circle cx="120" cy="300" r="3" /><circle cx="700" cy="200" r="2.6" />
        <circle cx="640" cy="330" r="3" /><circle cx="180" cy="180" r="2.4" />
      </g>
    </svg>
  );
}

/* ============================================================
   14 — VERDICT (True or False): two buttons, no hiding place
   ============================================================ */
function VerdictArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ve-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0F172A" />
          <stop offset="1" stopColor="#1E293B" />
        </linearGradient>
        <filter id="ve-blur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>

      <rect width="800" height="500" fill="url(#ve-bg)" />

      {/* question mark above */}
      <text
        x="400"
        y="118"
        textAnchor="middle"
        fontFamily="var(--font-game-mono), monospace"
        fontWeight="700"
        fontSize="72"
        fill="#FDE68A"
      >
        ?
      </text>

      {/* glows */}
      <circle cx="225" cy="260" r="110" fill="#16A34A" opacity="0.4" filter="url(#ve-blur)" />
      <circle cx="575" cy="260" r="110" fill="#DC2626" opacity="0.4" filter="url(#ve-blur)" />

      {/* TRUE panel */}
      <g>
        <rect x="100" y="150" width="250" height="220" rx="28" fill="#16A34A" />
        <rect x="100" y="150" width="250" height="220" rx="28" fill="none" stroke="#86EFAC" strokeWidth="3" opacity="0.8" />
        <path d="M160 258 l45 45 95 -105" stroke="#fff" strokeWidth="17" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text
          x="225"
          y="340"
          textAnchor="middle"
          fontFamily="var(--font-game-mono), monospace"
          fontWeight="700"
          fontSize="30"
          fill="#fff"
          letterSpacing="4"
        >
          TRUE
        </text>
      </g>

      {/* FALSE panel */}
      <g>
        <rect x="450" y="150" width="250" height="220" rx="28" fill="#DC2626" />
        <rect x="450" y="150" width="250" height="220" rx="28" fill="none" stroke="#FCA5A5" strokeWidth="3" opacity="0.8" />
        <path d="M525 210 l100 100 M625 210 l-100 100" stroke="#fff" strokeWidth="17" fill="none" strokeLinecap="round" />
        <text
          x="575"
          y="340"
          textAnchor="middle"
          fontFamily="var(--font-game-mono), monospace"
          fontWeight="700"
          fontSize="30"
          fill="#fff"
          letterSpacing="4"
        >
          FALSE
        </text>
      </g>

      {/* sparkles */}
      <g fill="#fff" opacity="0.8">
        <path d="M110 110 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
        <path d="M700 120 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4 Z" />
        <path d="M400 420 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" />
      </g>
    </svg>
  );
}

/* ============================================================
   15 — RIDDLE (Riddle): one big question in the dark
   ============================================================ */
function RiddleArt() {
  const small: { x: number; y: number; s: number; o: number }[] = [
    { x: 140, y: 150, s: 66, o: 0.7 },
    { x: 660, y: 140, s: 58, o: 0.6 },
    { x: 120, y: 390, s: 46, o: 0.5 },
    { x: 680, y: 390, s: 74, o: 0.65 },
    { x: 330, y: 90, s: 42, o: 0.5 },
    { x: 500, y: 440, s: 40, o: 0.45 },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ri-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E1B4B" />
          <stop offset="1" stopColor="#0F0A2E" />
        </linearGradient>
        <filter id="ri-blur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      <rect width="800" height="500" fill="url(#ri-bg)" />

      {/* stars */}
      <g fill="#fff">
        <circle cx="70" cy="70" r="2.6" /><circle cx="250" cy="60" r="1.8" />
        <circle cx="560" cy="70" r="2.2" /><circle cx="740" cy="90" r="1.6" />
        <circle cx="200" cy="440" r="2" /><circle cx="600" cy="450" r="2.2" />
        <circle cx="90" cy="260" r="1.8" /><circle cx="730" cy="260" r="2" />
      </g>

      {/* hero question mark — blurred glow + crisp face */}
      <text
        x="400"
        y="350"
        textAnchor="middle"
        fontFamily="var(--font-game-mono), monospace"
        fontWeight="700"
        fontSize="280"
        fill="#F5C242"
        opacity="0.5"
        filter="url(#ri-blur)"
      >
        ?
      </text>
      <text
        x="400"
        y="350"
        textAnchor="middle"
        fontFamily="var(--font-game-mono), monospace"
        fontWeight="700"
        fontSize="280"
        fill="#F5C242"
      >
        ?
      </text>

      {/* floating questions */}
      {small.map((q, i) => (
        <text
          key={i}
          x={q.x}
          y={q.y}
          textAnchor="middle"
          fontFamily="var(--font-game-mono), monospace"
          fontWeight="700"
          fontSize={q.s}
          fill="#E7DBFF"
          opacity={q.o}
        >
          ?
        </text>
      ))}

      {/* vignette */}
      <rect width="800" height="500" fill="none" stroke="#0F0A2E" strokeWidth="40" opacity="0.35" />
    </svg>
  );
}

/* ============================================================
   16 — MEASURE (Size It Up): how big is it, really?
   ============================================================ */
function MeasureArt() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="me-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FEF3C7" />
          <stop offset="1" stopColor="#FDE68A" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#me-bg)" />
      <circle cx="660" cy="70" r="90" fill="#FFF9D8" opacity="0.9" />
      <circle cx="660" cy="70" r="24" fill="#FDE047" />
      <Bird x={120} y={90} s={1.1} opacity={0.6} />
      <Bird x={180} y={120} s={0.85} opacity={0.45} />

      {/* ground */}
      <rect y="370" width="800" height="130" fill="#D9A441" opacity="0.45" />
      <ellipse cx="210" cy="374" rx="70" ry="10" fill="#92400E" opacity="0.25" />
      <ellipse cx="560" cy="374" rx="110" ry="12" fill="#92400E" opacity="0.25" />

      {/* small tree */}
      <g>
        <rect x="202" y="330" width="16" height="40" fill="#92400E" />
        <path d="M210 220 L182 280 L238 280 Z" fill="#15803D" />
        <path d="M210 250 L170 330 L250 330 Z" fill="#166534" />
      </g>
      {/* large tree */}
      <g>
        <rect x="548" y="300" width="24" height="70" fill="#92400E" />
        <path d="M560 130 L510 230 L610 230 Z" fill="#15803D" />
        <path d="M560 180 L490 300 L630 300 Z" fill="#166534" />
      </g>

      {/* resize arrow between them */}
      <g stroke="#B45309" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M300 200 H470" />
        <path d="M300 200 l18 -10 M300 200 l18 10" />
        <path d="M470 200 l-18 -10 M470 200 l-18 10" />
      </g>
      <text
        x="385"
        y="172"
        textAnchor="middle"
        fontFamily="var(--font-game-mono), monospace"
        fontWeight="700"
        fontSize="36"
        fill="#92400E"
      >
        ×3
      </text>

      {/* ruler strip */}
      <rect x="60" y="420" width="680" height="44" rx="10" fill="#fff" opacity="0.9" />
      <g stroke="#92400E" strokeWidth="2.5" strokeLinecap="round">
        {Array.from({ length: 35 }, (_, i) => (
          <line
            key={i}
            x1={80 + i * 19}
            y1="428"
            x2={80 + i * 19}
            y2={i % 5 === 0 ? 456 : 444}
          />
        ))}
      </g>
      <g fontFamily="var(--font-game-mono), monospace" fontWeight="700" fontSize="16" fill="#92400E" textAnchor="middle">
        <text x="80" y="442">1</text>
        <text x="175" y="442">2</text>
        <text x="270" y="442">3</text>
        <text x="365" y="442">4</text>
        <text x="460" y="442">5</text>
        <text x="555" y="442">6</text>
        <text x="650" y="442">7</text>
      </g>
    </svg>
  );
}

/* ============================================================
   17 — CROWD (Otto): one of them is Otto — find him
   ============================================================ */
function AnimalFace({
  x,
  y,
  c,
  hat,
}: {
  x: number;
  y: number;
  c: string;
  hat?: "cap" | "band";
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="-22" cy="-24" r="11" fill={c} />
      <circle cx="22" cy="-24" r="11" fill={c} />
      <circle r="34" fill={c} />
      {hat === "cap" && <path d="M-24 -22 Q0 -52 24 -22 L24 -16 L-24 -16 Z" fill="#DC2626" />}
      {hat === "band" && <rect x="-26" y="-30" width="52" height="12" rx="6" fill="#2563EB" />}
      <circle cx="-11" cy="-4" r="3.6" fill="#1F2937" />
      <circle cx="11" cy="-4" r="3.6" fill="#1F2937" />
      <path d="M-8 10 Q0 18 8 10" stroke="#1F2937" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  );
}

function CrowdArt() {
  const faces: { x: number; y: number; c: string; hat?: "cap" | "band" }[] = [
    { x: 150, y: 160, c: "#FCA5A5" },
    { x: 275, y: 160, c: "#FDBA74" },
    { x: 400, y: 160, c: "#FDE68A", hat: "cap" },
    { x: 525, y: 160, c: "#A7F3D0" },
    { x: 650, y: 160, c: "#BAE6FD" },
    { x: 150, y: 275, c: "#DDD6FE" },
    { x: 275, y: 275, c: "#FBCFE8", hat: "band" },
    { x: 400, y: 275, c: "#FDE68A" },
    { x: 525, y: 275, c: "#A7F3D0" },
    { x: 650, y: 275, c: "#FCA5A5" },
    { x: 150, y: 390, c: "#BAE6FD" },
    { x: 275, y: 390, c: "#FDBA74" },
    { x: 400, y: 390, c: "#DDD6FE", hat: "cap" },
    { x: 525, y: 390, c: "#FBCFE8" },
    { x: 650, y: 390, c: "#A7F3D0", hat: "band" },
  ];
  const bunting: { x: number; y: number; c: string }[] = [
    { x: 100, y: 48, c: "#F4407A" },
    { x: 200, y: 56, c: "#F5C242" },
    { x: 300, y: 60, c: "#22D3EE" },
    { x: 400, y: 60, c: "#4ADE80" },
    { x: 500, y: 56, c: "#8B5CF6" },
    { x: 600, y: 48, c: "#F4407A" },
    { x: 700, y: 38, c: "#F5C242" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="cr-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FEF3C7" />
          <stop offset="1" stopColor="#FBD38D" />
        </linearGradient>
      </defs>

      <rect width="800" height="500" fill="url(#cr-bg)" />

      {/* bunting */}
      <path d="M0 30 Q400 70 800 20" stroke="#92400E" strokeWidth="3" fill="none" />
      {bunting.map((b, i) => (
        <path key={i} d={`M${b.x - 14} ${b.y} L${b.x + 14} ${b.y} L${b.x} ${b.y + 26} Z`} fill={b.c} />
      ))}

      {/* the crowd */}
      {faces.map((f, i) => (
        <AnimalFace key={i} x={f.x} y={f.y} c={f.c} hat={f.hat} />
      ))}

      {/* the magnifier finds one of them */}
      <g>
        <circle cx="525" cy="275" r="52" fill="none" stroke="#F59E0B" strokeWidth="6" />
        <circle cx="525" cy="275" r="52" fill="#fff" opacity="0.12" />
        <path d="M562 312 L594 344" stroke="#92400E" strokeWidth="9" strokeLinecap="round" />
        <path d="M525 200 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z" fill="#F59E0B" />
      </g>
    </svg>
  );
}

/** Number tiles marching up a rising line — 2, 6, 12, 20, ? */
function SequenceArt() {
  const tiles = [
    { x: 120, y: 300, n: "2", c: "#134E4A" },
    { x: 250, y: 250, n: "6", c: "#0F766E" },
    { x: 380, y: 195, n: "12", c: "#14B8A6" },
    { x: 510, y: 140, n: "20", c: "#2DD4BF" },
    { x: 640, y: 85, n: "?", c: "#F5C242" },
  ];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sq-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B3B39" />
          <stop offset="1" stopColor="#042F2E" />
        </linearGradient>
        <radialGradient id="sq-vig" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#sq-bg)" />

      {/* faint grid */}
      <g stroke="#fff" strokeWidth="1" opacity="0.06">
        {[100, 200, 300, 400, 500, 600, 700].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="500" />
        ))}
        {[100, 200, 300, 400].map((y) => (
          <line key={y} x1="0" y1={y} x2="800" y2={y} />
        ))}
      </g>

      {/* rising trend line through the tiles */}
      <path
        d="M155 335 L285 285 L415 230 L545 175 L675 120"
        stroke="#5EEAD4"
        strokeWidth="4"
        strokeDasharray="2 10"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />

      {/* number tiles */}
      {tiles.map((t, i) => (
        <g key={i}>
          <rect x={t.x} y={t.y} width="86" height="86" rx="18" fill={t.c} opacity="0.95" />
          <rect x={t.x} y={t.y} width="86" height="86" rx="18" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
          <text
            x={t.x + 43}
            y={t.y + 58}
            textAnchor="middle"
            fontFamily="var(--font-game-mono), monospace"
            fontWeight="700"
            fontSize="42"
            fill="#fff"
          >
            {t.n}
          </text>
        </g>
      ))}

      {/* vignette */}
      <rect width="800" height="500" fill="url(#sq-vig)" opacity="0.5" />
    </svg>
  );
}

const ART: Record<GameArtKind, () => React.JSX.Element> = {
  ocean: OceanArt,
  sky: SkyArt,
  meadow: MeadowArt,
  space: SpaceArt,
  studio: StudioArt,
  arcade: ArcadeArt,
  maze: MazeArt,
  street: StreetArt,
  tiles: TilesArt,
  rink: RinkArt,
  groups: GroupsArt,
  music: MusicArt,
  balance: BalanceArt,
  verdict: VerdictArt,
  riddle: RiddleArt,
  measure: MeasureArt,
  crowd: CrowdArt,
  sequence: SequenceArt,
  logo: LogoArt,
};

export function GameArt({ kind }: { kind: GameArtKind }) {
  const Scene = ART[kind];
  return <Scene />;
}
