import type { ComputedShopStatus } from "@/types/database";

interface CertificateStampProps {
  status: ComputedShopStatus;
}

const STAMP_CONFIG: Record<
  ComputedShopStatus,
  { text: string; color: string; fontSize: number; letterSpacing: number }
> = {
  active: {
    text: "VERIFIED",
    color: "#159a43",
    fontSize: 42,
    letterSpacing: 3,
  },
  expired: {
    text: "EXPIRED",
    color: "#df790a",
    fontSize: 42,
    letterSpacing: 3,
  },
  revoked: {
    text: "REVOKED",
    color: "#dc1f1f",
    fontSize: 42,
    letterSpacing: 3,
  },
};

export function CertificateStamp({ status }: CertificateStampProps) {
  const cfg = STAMP_CONFIG[status];

  return (
    <div className="flex justify-center select-none">
      <svg
        viewBox="0 0 276 160"
        className="w-[136px] sm:w-[170px] md:w-[186px] h-auto"
        role="img"
        aria-label={`${cfg.text} status stamp`}
      >
        <defs>
          <mask id={`stamp-distress-${status}`}>
            <rect x="0" y="0" width="260" height="112" fill="white" />
            {/* Subtle ink-grain speckles for an authentic rubber stamp texture */}
            <circle cx="24" cy="28" r="1.4" fill="black" />
            <circle cx="48" cy="18" r="1.1" fill="black" />
            <circle cx="92" cy="84" r="1.5" fill="black" />
            <circle cx="144" cy="22" r="1.2" fill="black" />
            <circle cx="198" cy="78" r="1.6" fill="black" />
            <circle cx="232" cy="40" r="1.3" fill="black" />
            <circle cx="64" cy="54" r="1.2" fill="black" />
            <circle cx="118" cy="46" r="1.1" fill="black" />
            <circle cx="176" cy="58" r="1.3" fill="black" />
            <circle cx="215" cy="92" r="1.1" fill="black" />
            <rect x="34" y="10" width="6" height="2" fill="black" opacity="0.55" />
            <rect x="160" y="96" width="8" height="2" fill="black" opacity="0.55" />
            <rect x="206" y="12" width="5" height="2" fill="black" opacity="0.45" />
            <rect x="74" y="96" width="7" height="2" fill="black" opacity="0.45" />
          </mask>
        </defs>

        <g transform="rotate(-12 138 80) translate(8 24)">
          <g mask={`url(#stamp-distress-${status})`}>
            {/* Outer and inner rectangular stamp borders */}
            <rect
              x="6"
              y="8"
              width="248"
              height="96"
              rx="5"
              fill="none"
              stroke={cfg.color}
              strokeWidth="5"
            />
            <rect
              x="14"
              y="16"
              width="232"
              height="80"
              rx="2"
              fill="none"
              stroke={cfg.color}
              strokeWidth="2.5"
            />
            <text
              x="130"
              y="71"
              textAnchor="middle"
              fill={cfg.color}
              fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize={cfg.fontSize}
              letterSpacing={cfg.letterSpacing}
            >
              {cfg.text}
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}
