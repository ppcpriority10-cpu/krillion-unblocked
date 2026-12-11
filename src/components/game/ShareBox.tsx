"use client";

import { useEffect, useState } from "react";
import { clipboardCopy } from "@/lib/share";
import {
  canNativeShareImage,
  downloadBlob,
  renderResultImage,
  resultImageFilename,
  shareImageFile,
  whatsAppShareUrl,
} from "@/lib/share-image";

interface ShareBoxProps {
  text: string;
  label?: string;
  /**
   * Dark variant for dark-screen games (Otto, Group Up, True or False,
   * Size It Up). Default false — the existing 7 games keep the cream look.
   */
  dark?: boolean;
  /** Game accent colour (hex) used for the result-image card header. */
  accent?: string;
}

/** Spoiler-free result text with copy, WhatsApp and result-as-image sharing. */
export function ShareBox({ text, label, dark = false, accent }: ShareBoxProps) {
  // Callers that pass an explicit label keep it (per-game wording, owned
  // by the game components); otherwise the default heading is used.
  const heading = label ?? "Share your result";
  const [copied, setCopied] = useState(false);
  const [makingImage, setMakingImage] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageSaved, setImageSaved] = useState(false);
  const [imageShared, setImageShared] = useState(false);
  const [canShare, setCanShare] = useState(false);

  // Native file sharing exists mainly on mobile — check once on mount.
  useEffect(() => {
    setCanShare(canNativeShareImage());
  }, []);

  const flash = (setter: (v: boolean) => void) => {
    setter(true);
    window.setTimeout(() => setter(false), 2200);
  };

  const copy = async () => {
    const ok = await clipboardCopy(text);
    if (ok) flash(setCopied);
  };

  const makeImage = async (): Promise<Blob | null> => {
    setMakingImage(true);
    setImageError(false);
    try {
      return await renderResultImage(text, { accent, dark });
    } catch {
      setImageError(true);
      return null;
    } finally {
      setMakingImage(false);
    }
  };

  const saveImage = async () => {
    const blob = await makeImage();
    if (!blob) return;
    downloadBlob(blob, resultImageFilename(text));
    flash(setImageSaved);
  };

  const shareImage = async () => {
    const blob = await makeImage();
    if (!blob) return;
    const ok = await shareImageFile(blob, resultImageFilename(text), text);
    if (ok) flash(setImageShared);
    else {
      // Sheet unavailable after all — fall back to a download.
      downloadBlob(blob, resultImageFilename(text));
      flash(setImageSaved);
    }
  };

  return (
    <div
      className={
        dark
          ? "rounded-xl border border-white/15 bg-white/5 p-4"
          : "rounded-xl border border-border bg-muted/40 p-4"
      }
    >
      <p
        className={
          dark
            ? "text-xs font-bold uppercase tracking-[0.16em] text-white/60"
            : "text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground"
        }
      >
        {heading}
      </p>
      <pre
        className={
          dark
            ? "scroll-slim mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[13px] leading-relaxed text-white/90"
            : "scroll-slim mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-3 font-mono text-[13px] leading-relaxed text-foreground/90"
        }
      >
        {text}
      </pre>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {copied ? "Copied ✓" : "Copy result"}
        </button>

        {/* WhatsApp — shares the score text + play link straight to a chat. */}
        <a
          href={whatsAppShareUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-[#25d366] px-6 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          {"Share on WhatsApp"}
        </a>

        {/* Result as an image card — download, or native share sheet on mobile. */}
        <button
          type="button"
          onClick={saveImage}
          disabled={makingImage}
          className={
            dark
              ? "rounded-lg border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
              : "rounded-lg border border-border bg-card px-6 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          }
        >
          {makingImage ? "Making image…" : imageSaved ? "Image saved ✓" : "Save as image"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={shareImage}
            disabled={makingImage}
            className={
              dark
                ? "rounded-lg border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
                : "rounded-lg border border-border bg-card px-6 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            }
          >
            {imageShared ? "Shared ✓" : "Share image"}
          </button>
        )}
      </div>

      {imageError && (
        <p className="mt-2 text-xs text-red-600">
          {"Couldn't make the image — try copying the result instead."}
        </p>
      )}
    </div>
  );
}
