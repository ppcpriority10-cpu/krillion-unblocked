/** Result-as-image: render a game's share text as a pretty PNG card
 * (canvas, no new dependency) for WhatsApp status / chats, plus
 * download + native-share helpers.
 *
 * The footer link comes from SITE_URL (via ./share), so it picks up the
 * live-host URL automatically once SITE.url is fixed.
 */
import { SITE_URL } from "./share";

export interface ResultImageOptions {
  /** Game accent colour (hex) used for the header band. Defaults to the site primary. */
  accent?: string;
  /** Dark card (for dark-screen games such as Otto / Group Up / True or False / Size It Up). */
  dark?: boolean;
  width?: number;
  height?: number;
}

const DEFAULT_ACCENT = "#1d4ed8";

/** "krillion-unblocked-10-dec-2026.png" style filename from the share text. */
export function resultImageFilename(text: string): string {
  const first = (text.split("\n")[0] ?? "").trim();
  const slug = first
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return `${slug || "krillion-result"}.png`;
}

/** Darken a #rrggbb colour by `amount` (0–1). Falls back to the input on bad hex. */
function shade(hex: string, amount: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = Math.max(0, Math.round(((n >> 16) & 0xff) * (1 - amount)));
  const g = Math.max(0, Math.round(((n >> 8) & 0xff) * (1 - amount)));
  const b = Math.max(0, Math.round((n & 0xff) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const words = raw.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push("");
      continue;
    }
    let line = words[0];
    for (const word of words.slice(1)) {
      const test = `${line} ${word}`;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Render the share text as a 1080×1350 PNG card:
 * accent header band, first line as the big title, the rest as body,
 * footer with the site link. Returns a PNG Blob.
 */
export async function renderResultImage(
  text: string,
  opts: ResultImageOptions = {}
): Promise<Blob> {
  const accent = opts.accent ?? DEFAULT_ACCENT;
  const dark = opts.dark ?? false;
  const width = opts.width ?? 1080;
  const height = opts.height ?? 1350;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");

  const bg = dark ? "#081c2c" : "#faf6ee";
  const panel = dark ? "#0e3249" : "#ffffff";
  const ink = dark ? "#ffffff" : "#0b2233";
  const soft = dark ? "rgba(255,255,255,0.65)" : "#6e6759";
  const border = dark ? "rgba(255,255,255,0.16)" : "#e7dfcb";
  const host = SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");

  // Background + header band.
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const band = ctx.createLinearGradient(0, 0, width, 0);
  band.addColorStop(0, accent);
  band.addColorStop(1, shade(accent, 0.45));
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, width, 300);

  // Header: site wordmark.
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("🦑  KRILLION UNBLOCKED", 72, 110);
  ctx.font = "600 34px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("Free daily browser games", 72, 168);

  // Card panel.
  const pad = 72;
  const panelY = 360;
  const panelH = height - panelY - 200;
  ctx.fillStyle = panel;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  roundRect(ctx, pad, panelY, width - pad * 2, panelH, 36);
  ctx.fill();
  ctx.stroke();

  // Title = first line, body = the rest.
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const title = lines[0] ?? "My result";
  const body = lines.slice(1);
  const innerX = pad + 56;
  const innerW = width - pad * 2 - 112;

  let y = panelY + 110;
  ctx.fillStyle = ink;
  ctx.font = "800 62px system-ui, -apple-system, 'Segoe UI', sans-serif";
  const titleLines = wrapLines(ctx, title, innerW);
  for (const line of titleLines) {
    ctx.fillText(line, innerX, y);
    y += 78;
  }

  // Divider under the title.
  y += 8;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + 140, y);
  ctx.stroke();
  y += 72;

  // Body: shrink the font until it fits the panel.
  let bodySize = 42;
  let bodyLines: string[] = [];
  while (bodySize >= 30) {
    ctx.font = `500 ${bodySize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    bodyLines = body.flatMap((l) => wrapLines(ctx, l, innerW));
    if (y + bodyLines.length * (bodySize + 22) <= panelY + panelH - 40) break;
    bodySize -= 4;
  }
  ctx.fillStyle = soft;
  ctx.font = `500 ${bodySize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  for (const line of bodyLines) {
    ctx.fillText(line, innerX, y);
    y += bodySize + 22;
  }

  // Footer.
  ctx.fillStyle = soft;
  ctx.font = "700 36px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(`Play free · ${host}`, pad, height - 96);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not render the image."))),
      "image/png"
    );
  });
}

/** Trigger a browser download of a Blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** True when the browser can natively share a PNG file (mobile share sheet). */
export function canNativeShareImage(): boolean {
  try {
    if (typeof navigator === "undefined" || !navigator.canShare) return false;
    return navigator.canShare({
      files: [new File([], "test.png", { type: "image/png" })],
    });
  } catch {
    return false;
  }
}

/**
 * Share the PNG via the native share sheet. Returns true if the sheet was
 * opened (user may still cancel), false when unsupported or it failed.
 */
export async function shareImageFile(
  blob: Blob,
  filename: string,
  text?: string
): Promise<boolean> {
  try {
    const file = new File([blob], filename, { type: "image/png" });
    if (typeof navigator === "undefined" || !navigator.canShare?.({ files: [file] })) {
      return false;
    }
    await navigator.share({ files: [file], ...(text ? { text } : {}) });
    return true;
  } catch {
    return false;
  }
}

/** WhatsApp share link for the result text — opens the chat picker (no number needed). */
export function whatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
