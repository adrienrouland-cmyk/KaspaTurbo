import type { VendorKey } from "@/lib/mock";
import { VENDOR_PATHS } from "./vendor-paths";

/** Monochrome vendor glyph (noir by default) so the bill logos sit quietly inside the DA. */
export function VendorLogo({ vendor, size = 20, className }: { vendor: VendorKey; size?: number; className?: string }) {
  if (vendor === "aws") {
    // simple-icons no longer ships AWS: lowercase wordmark + smile, drawn to the same 24px box
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-label="AWS" role="img">
        <text x="12" y="13.2" textAnchor="middle" fontSize="9.6" fontWeight="700" fontFamily="Arial, Helvetica, sans-serif" fill="currentColor" letterSpacing="-0.3">
          aws
        </text>
        <path d="M5.4 16.1c3.9 2.3 9.2 2.3 13 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="m16.6 15.2 1.9.8-.6 1.9" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} role="img" aria-label={vendor}>
      <path d={VENDOR_PATHS[vendor]} fill="currentColor" />
    </svg>
  );
}
