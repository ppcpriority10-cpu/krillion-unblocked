"use client";

/** Print button for the print view — window.print() only. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-primary px-8 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 print:hidden"
    >
      🖨️ Print today&apos;s dive
    </button>
  );
}
