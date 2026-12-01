import { SamathiMark } from "./SamathiMark";

/**
 * Tactile A4 letterpad specimen built in code for the landing hero.
 * Shows the exact product material: cream paper, Reference ID, QR block, and seal.
 */
export function LetterpadSpecimen() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="rounded-2xl border border-[#171c1a]/12 bg-[#ffffff] p-5 shadow-[0_8px_24px_rgba(23,28,26,0.06)]">
        {/* Inner archival double border */}
        <div className="rounded-xl border border-[#171c1a]/15 p-4 space-y-4 bg-[#fdfcf9]">
          {/* Letterhead row */}
          <div className="flex items-start justify-between gap-3 border-b border-[#171c1a]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <SamathiMark className="h-7 w-7 text-[#0f5e4d] shrink-0" />
              <div className="leading-tight">
                <p className="text-xs font-medium text-[#171c1a]">
                  Hygiene Waste Management Samathi
                </p>
                <p className="text-[11px] text-[#69726d]">Sanitation Clearance Letterpad</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16a34a]/25 bg-[#16a34a]/10 px-2 py-0.5 text-xs font-medium text-[#146c38]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
              Active
            </span>
          </div>

          {/* Reference ID strip */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#171c1a]/10 bg-[#f7f5f0] px-3 py-2">
            <span className="text-xs text-[#69726d]">Reference ID</span>
            <span className="font-mono text-sm font-medium tracking-wider text-[#171c1a] tabular-nums">
              HWMS-8K9P2X4M
            </span>
          </div>

          {/* Plausible Kerala shop details */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
            <div className="col-span-2">
              <dt className="text-[#69726d]">Establishment</dt>
              <dd className="font-medium text-[#171c1a] mt-0.5">
                Malabar Spice &amp; Provision Store
              </dd>
            </div>
            <div>
              <dt className="text-[#69726d]">Ward / Panchayat</dt>
              <dd className="font-medium text-[#171c1a] mt-0.5">Ward 14 — Kottayam</dd>
            </div>
            <div>
              <dt className="text-[#69726d]">Valid until</dt>
              <dd className="font-medium text-[#171c1a] mt-0.5 tabular-nums">30/11/2027</dd>
            </div>
          </dl>

          {/* Bottom QR + Physical seal area */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#171c1a]/10">
            <div className="rounded-lg border border-[#171c1a]/12 bg-white p-2.5 flex items-center gap-2.5">
              {/* Crisp deterministic QR pattern */}
              <svg
                viewBox="0 0 21 21"
                className="h-11 w-11 shrink-0 text-[#171c1a]"
                aria-hidden="true"
              >
                <rect
                  x="0"
                  y="0"
                  width="7"
                  height="7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <rect x="2" y="2" width="3" height="3" fill="currentColor" />
                <rect
                  x="14"
                  y="0"
                  width="7"
                  height="7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <rect x="16" y="2" width="3" height="3" fill="currentColor" />
                <rect
                  x="0"
                  y="14"
                  width="7"
                  height="7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <rect x="2" y="16" width="3" height="3" fill="currentColor" />
                <rect x="9" y="1" width="2" height="2" fill="currentColor" />
                <rect x="9" y="5" width="2" height="3" fill="currentColor" />
                <rect x="1" y="9" width="3" height="2" fill="currentColor" />
                <rect x="6" y="9" width="3" height="2" fill="currentColor" />
                <rect x="11" y="9" width="2" height="2" fill="currentColor" />
                <rect x="15" y="9" width="3" height="2" fill="currentColor" />
                <rect x="9" y="12" width="2" height="3" fill="currentColor" />
                <rect x="13" y="13" width="3" height="2" fill="currentColor" />
                <rect x="18" y="13" width="3" height="3" fill="currentColor" />
                <rect x="12" y="17" width="3" height="3" fill="currentColor" />
                <rect x="17" y="18" width="4" height="3" fill="currentColor" />
              </svg>
              <div className="leading-tight">
                <p className="text-[11px] font-medium text-[#171c1a]">Scan to verify</p>
                <p className="text-[11px] text-[#69726d] font-mono">pramanam</p>
              </div>
            </div>

            <div className="rounded-lg border border-dashed border-[#0f5e4d]/40 bg-[#f7f5f0]/60 p-2.5 flex flex-col items-center justify-center text-center">
              <div className="h-8 w-8 rounded-full border border-[#0f5e4d]/45 flex items-center justify-center text-[9px] font-medium text-[#0f5e4d]">
                SEAL
              </div>
              <p className="mt-1 text-[10px] text-[#69726d]">Official physical stamp</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
