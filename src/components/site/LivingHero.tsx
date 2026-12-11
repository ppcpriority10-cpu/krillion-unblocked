/**
 * Living home hero (beauty 11 + 12, redesigned) — a deep-ocean band over
 * the home page hero: three slow wave layers, drifting bubbles, three
 * floating krill and a soft top light, code-only (CSS + the krill-v2 SVG
 * already in public/). No heavy images, nothing fetched beyond the one
 * small SVG. Purely decorative: pointer-events off, aria-hidden, and every
 * animation stops under prefers-reduced-motion (still, calm hero).
 *
 * Rendered inside the hero section of src/app/page.tsx only. The hero
 * band itself is dark navy (bg-steel + depth overlays in page.tsx), so
 * the waves, bubbles and krill tints here are white-based.
 */
export function LivingHero() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      {/* soft top light + deep tint rising from the bottom of the hero */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/[0.07] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/30 via-black/10 to-transparent" />

      {/* three slow wave layers, drifting in opposite directions */}
      <svg
        className="ku-hero-wave absolute -bottom-1 left-0 h-16 w-full text-white/[0.12]"
        viewBox="0 0 1200 56"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        <path d="M0 28 Q 75 8 150 28 T 300 28 T 450 28 T 600 28 T 750 28 T 900 28 T 1050 28 T 1200 28 V56 H0 Z" />
      </svg>
      <svg
        className="ku-hero-wave ku-hero-wave-slow absolute -bottom-1 left-0 h-11 w-full text-white/[0.07]"
        viewBox="0 0 1200 56"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        <path d="M0 32 Q 100 14 200 32 T 400 32 T 600 32 T 800 32 T 1000 32 T 1200 32 V56 H0 Z" />
      </svg>
      <svg
        className="ku-hero-wave absolute -bottom-1 left-0 h-7 w-full text-white/[0.05]"
        viewBox="0 0 1200 56"
        preserveAspectRatio="none"
        fill="currentColor"
        style={{ animationDuration: "17s", animationDirection: "alternate-reverse" }}
      >
        <path d="M0 24 Q 60 10 120 24 T 240 24 T 360 24 T 480 24 T 600 24 T 720 24 T 840 24 T 960 24 T 1080 24 T 1200 24 V56 H0 Z" />
      </svg>

      {/* big krill, right side — slow swim + bob */}
      <span className="ku-hero-swim absolute right-[6%] top-[14%] hidden sm:block">
        <img
          src="/krill-v2.svg"
          alt=""
          width={132}
          height={77}
          draggable={false}
          className="ku-hero-bob h-[77px] w-[132px]"
        />
      </span>
      {/* small krill, left side — opposite phase, fainter */}
      <span className="ku-hero-swim ku-hero-swim-rev absolute bottom-[24%] left-[4%] hidden md:block">
        <img
          src="/krill-v2.svg"
          alt=""
          width={72}
          height={42}
          draggable={false}
          className="ku-hero-bob ku-hero-bob-slow h-[42px] w-[72px] opacity-80"
        />
      </span>
      {/* tiny krill, mid-right — slowest, faintest, for depth */}
      <span className="ku-hero-swim absolute bottom-[38%] right-[34%] hidden lg:block">
        <img
          src="/krill-v2.svg"
          alt=""
          width={48}
          height={28}
          draggable={false}
          className="ku-hero-bob ku-hero-bob-slow h-[28px] w-[48px] opacity-60"
          style={{ animationDuration: "5.6s" }}
        />
      </span>

      {/* rising bubbles, scattered across the band */}
      <span className="ku-hero-bubble absolute bottom-2 right-[24%] h-2.5 w-2.5 rounded-full border border-white/30 bg-white/10" />
      <span
        className="ku-hero-bubble absolute bottom-2 right-[30%] h-1.5 w-1.5 rounded-full border border-white/30 bg-white/10"
        style={{ animationDelay: "2.2s" }}
      />
      <span
        className="ku-hero-bubble absolute bottom-2 left-[38%] h-2 w-2 rounded-full border border-white/25 bg-white/10"
        style={{ animationDelay: "4.1s" }}
      />
      <span
        className="ku-hero-bubble absolute bottom-2 left-[12%] h-1.5 w-1.5 rounded-full border border-white/25 bg-white/10"
        style={{ animationDelay: "1.1s", animationDuration: "8.5s" }}
      />
      <span
        className="ku-hero-bubble absolute bottom-2 right-[46%] h-3 w-3 rounded-full border border-white/20 bg-white/[0.07]"
        style={{ animationDelay: "5.4s", animationDuration: "9s" }}
      />
      <span
        className="ku-hero-bubble absolute bottom-2 left-[62%] h-1 w-1 rounded-full border border-white/30 bg-white/10"
        style={{ animationDelay: "3.3s", animationDuration: "6s" }}
      />

      <style>{`
        @keyframes ku-hero-wave-drift {
          from { transform: translateX(-14px); }
          to { transform: translateX(14px); }
        }
        .ku-hero-wave { animation: ku-hero-wave-drift 9s ease-in-out infinite alternate; }
        .ku-hero-wave-slow { animation-duration: 13s; animation-direction: alternate-reverse; }
        @keyframes ku-hero-swim {
          from { transform: translateX(-22px); }
          to { transform: translateX(22px); }
        }
        .ku-hero-swim { animation: ku-hero-swim 8s ease-in-out infinite alternate; }
        .ku-hero-swim-rev { animation-direction: alternate-reverse; }
        @keyframes ku-hero-bob {
          0%, 100% { transform: translateY(0) rotate(-2deg); }
          50% { transform: translateY(-9px) rotate(2deg); }
        }
        .ku-hero-bob { animation: ku-hero-bob 3.2s ease-in-out infinite; }
        .ku-hero-bob-slow { animation-duration: 4.4s; animation-delay: 0.9s; }
        @keyframes ku-hero-bubble {
          0% { transform: translateY(0); opacity: 0; }
          15% { opacity: 0.9; }
          100% { transform: translateY(-120px); opacity: 0; }
        }
        .ku-hero-bubble { animation: ku-hero-bubble 7s ease-in infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ku-hero-wave, .ku-hero-swim, .ku-hero-bob, .ku-hero-bubble {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
