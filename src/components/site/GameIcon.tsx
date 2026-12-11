import { cn } from "@/lib/utils";

export type GameIconName =
  | "squid"
  | "balloon"
  | "grid"
  | "gauge"
  | "palette"
  | "pulse"
  | "city"
  | "dropper"
  | "scale"
  | "layers"
  | "check-x"
  | "coin"
  | "puck"
  | "car"
  | "puzzle"
  | "note"
  | "expand"
  | "magnifier"
  | "question"
  | "trend";

/** Original inline SVG icons (stroke follows currentColor). */
export function GameIcon({
  name,
  className,
}: {
  name: GameIconName;
  className?: string;
}) {
  const common = {
    className: cn("h-6 w-6", className),
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "squid":
      return (
        <svg {...common}>
          <path d="M12 3c3.6 0 6 2.5 6 5.8 0 1.8-.7 3.1-1.8 4.2H7.8C6.7 11.9 6 10.6 6 8.8 6 5.5 8.4 3 12 3Z" />
          <circle cx="9.8" cy="8.4" r="0.4" fill="currentColor" />
          <circle cx="14.2" cy="8.4" r="0.4" fill="currentColor" />
          <path d="M8 13c-.9 1.4-2.1 2.1-3.5 2.1M10.6 13v3.4c0 1.3-.6 2-1.6 2.4M13.4 13v4.6c0 1.1.5 1.8 1.4 2.2M16 13c.6 1.6 1.7 2.5 3.5 2.7" />
        </svg>
      );
    case "balloon":
      return (
        <svg {...common}>
          <path d="M12 2.5c3.3 0 5.5 2.4 5.5 5.6 0 3.4-2.7 6.4-5.5 6.4S6.5 11.5 6.5 8.1C6.5 4.9 8.7 2.5 12 2.5Z" />
          <path d="M12 14.5l-1 2.3h2l-1 2.2" />
          <path d="M9 21.5c1-1.2 2.3-1.2 3 0 .7 1.2 2 1.2 3 0" />
        </svg>
      );
    case "city":
      return (
        <svg {...common}>
          <path d="M4 21V9l4-2.5V21" />
          <path d="M10 21V4l5-2v19" />
          <path d="M17 21v-8l3-2v10" />
          <path d="M3 21h18" />
          <path d="M5.8 11h.8M5.8 14h.8M5.8 17h.8M12 7h.8M12 10h.8M12 13h.8M12 16h.8M18.6 14h.8M18.6 17h.8" />
        </svg>
      );
    case "grid":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
          <path d="M8.2 6.1h-1M16.9 16.9h-1M17 6.5l-1.6 2.4h2.2L16 11M7.7 16.4c0-1 .8-1.5 1.5-1.1.8.4.5 1.5-.4 2L7.5 19h2.2" />
        </svg>
      );
    case "gauge":
      return (
        <svg {...common}>
          <path d="M4.5 14.5a7.5 7.5 0 1 1 15 0" />
          <path d="M12 14.5 15.8 9" />
          <circle cx="12" cy="14.5" r="1.4" />
          <path d="M3 19h18" />
        </svg>
      );
    case "palette":
      return (
        <svg {...common}>
          <path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.4-1.1-1.7-1.1-2.9 0-1 .8-1.8 2-1.8h1.8c2.4 0 4.3-1.6 4.3-4C21 6.4 17 3 12 3Z" />
          <circle cx="8" cy="9" r="1" fill="currentColor" />
          <circle cx="12.5" cy="7" r="1" fill="currentColor" />
          <circle cx="7.5" cy="13.5" r="1" fill="currentColor" />
        </svg>
      );
    case "pulse":
      return (
        <svg {...common}>
          <rect x="3.5" y="6.5" width="4.6" height="11" rx="1.4" />
          <rect x="9.7" y="6.5" width="4.6" height="11" rx="1.4" />
          <rect x="15.9" y="6.5" width="4.6" height="11" rx="1.4" />
          <path d="M5.8 10v4M12 10v4M18.2 10v4" />
        </svg>
      );
    case "dropper":
      return (
        <svg {...common}>
          <path d="M12 3.5c2.5 3.2 6 6.6 6 10.2a6 6 0 1 1-12 0c0-3.6 3.5-7 6-10.2Z" />
          <path d="M9.6 13.6a2.6 2.6 0 0 0 2.1 2.5" />
        </svg>
      );
    case "scale":
      return (
        <svg {...common}>
          <path d="M12 4v16" />
          <path d="M8 20.5h8" />
          <path d="M4 7h16" />
          <path d="M6 7 3.4 13M6 7l2.6 6" />
          <path d="M3.4 13a2.6 2.6 0 0 0 5.2 0" />
          <path d="M18 7l-2.6 6M18 7l2.6 6" />
          <path d="M15.4 13a2.6 2.6 0 0 0 5.2 0" />
        </svg>
      );
    case "layers":
      return (
        <svg {...common}>
          <path d="m12 3 8.5 4.2a1 1 0 0 1 0 1.8L12 13.2 3.5 9a1 1 0 0 1 0-1.8L12 3Z" />
          <path d="m4.5 12.5 7.5 3.7 7.5-3.7" />
          <path d="m4.5 16.5 7.5 3.7 7.5-3.7" />
        </svg>
      );
    case "check-x":
      return (
        <svg {...common}>
          <path d="M3 12.5l3.5 3.5L11 11.5" />
          <path d="M15 8.5l5 5M20 8.5l-5 5" />
        </svg>
      );
    case "coin":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.8" />
          <path d="M12 9.4v5.2" />
          <path d="M13.8 10.2c-.5-.6-1.1-.9-1.8-.9-1 0-1.8.7-1.8 1.6 0 2.4 3.6 1.2 3.6 3.4 0 .9-.8 1.6-1.8 1.6-.7 0-1.3-.3-1.8-.9" />
        </svg>
      );
    case "puck":
      return (
        <svg {...common}>
          <circle cx="12" cy="10.5" r="7.8" />
          <path d="M4.2 10.5v3.2a7.8 5.2 0 0 0 15.6 0v-3.2" />
          <path d="M4.2 10.5a7.8 5.2 0 0 0 15.6 0" />
        </svg>
      );
    case "car":
      return (
        <svg {...common}>
          <path d="M4 15.5v-3l1.8-1V9.8A1.8 1.8 0 0 1 7.6 8h1.2l1.7-2.1A1.8 1.8 0 0 1 11.9 5h1.9a1.8 1.8 0 0 1 1.4.7L16.9 8h2.3A1.8 1.8 0 0 1 21 9.8v2.7l-1.5 1" />
          <path d="M3 15.5h18" />
          <circle cx="7.6" cy="17.2" r="1.9" />
          <circle cx="16.4" cy="17.2" r="1.9" />
          <path d="M9.5 17.2h4.9" />
        </svg>
      );
    case "puzzle":
      return (
        <svg {...common}>
          <path d="M5 5h5a2.5 2.5 0 0 1 5 0h4v5a2.5 2.5 0 0 0 0 5v4h-5a2.5 2.5 0 0 1-5 0H5v-5a2.5 2.5 0 0 0 0-5V5Z" />
        </svg>
      );
    case "note":
      return (
        <svg {...common}>
          <path d="M9 18.5V6l10-2v11.5" />
          <circle cx="6.5" cy="18.5" r="2.5" />
          <circle cx="16.5" cy="15.5" r="2.5" />
        </svg>
      );
    case "expand":
      return (
        <svg {...common}>
          <path d="M15 3h6v6" />
          <path d="M9 21H3v-6" />
          <path d="M21 3l-7 7" />
          <path d="M3 21l7-7" />
        </svg>
      );
    case "magnifier":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M15.8 15.8 21 21" />
        </svg>
      );
    case "question":
      return (
        <svg {...common}>
          <path d="M9.2 9a2.8 2.8 0 1 1 3.6 2.7c-.9.3-1.3.9-1.3 1.8v.5" />
          <circle cx="12" cy="17.2" r="0.4" fill="currentColor" />
        </svg>
      );
    case "trend":
      return (
        <svg {...common}>
          <path d="M3 17 L8.5 11.5 L12.5 14.5 L20 6.5" />
          <path d="M15.5 6.5 H20 V11" />
        </svg>
      );
  }
}
