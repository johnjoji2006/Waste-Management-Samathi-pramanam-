import { SamathiMark } from "./SamathiMark";
import { SAMATHI_CONFIG } from "@/config/samathi";

/**
 * Tactile A4 letterpad specimen framed cleanly inside the About card.
 */
export function LetterpadSpecimen() {
  return (
    <div className="w-full rounded-tl-[20px] rounded-br-[20px] rounded-tr-[6px] rounded-bl-[6px] border-4 border-[#eaf7df] bg-[#f8fafc] p-4 shadow-sm">
      <div className="rounded-xl border border-[#e1e4ed] bg-white p-4 space-y-3">
        <div className="flex items-start justify-between gap-2 border-b border-[#e1e4ed] pb-3">
          <div className="flex items-center gap-2.5">
            <SamathiMark className="h-8 w-8 shrink-0" />
            <div className="leading-tight">
              <p className="text-xs font-semibold text-[#1a3b8b]">
                {SAMATHI_CONFIG.organizationName}
              </p>
              <p className="text-[11px] font-mono text-[#444651]">
                {SAMATHI_CONFIG.registrationNo}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#76c043]/40 bg-[#eaf7df] px-2 py-0.5 text-[11px] font-semibold text-[#285410]">
            Active
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e1e4ed] bg-[#f8fafc] px-3 py-2">
          <span className="text-[11px] text-[#444651]">Reference ID</span>
          <span className="font-mono text-xs font-semibold tracking-wider text-[#1a3b8b] tabular-nums">
            HWMS-8K9P2X4M
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[11px] pt-1">
          <div>
            <p className="text-slate-500">Establishment</p>
            <p className="font-medium text-[#1a1b21]">Malabar Spice Traders</p>
          </div>
          <div>
            <p className="text-slate-500">Valid until</p>
            <p className="font-medium text-[#1a1b21] tabular-nums">30/11/2027</p>
          </div>
        </div>
      </div>
    </div>
  );
}
