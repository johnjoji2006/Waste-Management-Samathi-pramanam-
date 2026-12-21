"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { A4_HEIGHT, A4_WIDTH } from "@/lib/pdf/letterpad-layout";
import type { LetterpadElement, LetterpadLayoutConfig } from "@/types/database";

interface LetterpadCanvasProps {
  layout: LetterpadLayoutConfig;
  defaultDistrict: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<LetterpadElement>) => void;
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
  sampleQrDataUrl: string | null;
}

type DragMode =
  | {
      type: "move";
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    }
  | {
      type: "resize-se" | "resize-e";
      id: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
      keepAspect: boolean;
    }
  | {
      type: "rotate";
      id: string;
      centerClientX: number;
      centerClientY: number;
    };

export function LetterpadCanvas({
  layout,
  defaultDistrict,
  selectedId,
  onSelect,
  onUpdateElement,
  onGestureStart,
  onGestureEnd,
  sampleQrDataUrl,
}: LetterpadCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.95);
  const dragRef = useRef<DragMode | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    function updateScale() {
      if (!wrapperRef.current) return;
      const availableW = Math.max(280, wrapperRef.current.clientWidth - 16);
      setScale(Math.min(1.08, availableW / A4_WIDTH));
    }

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    function handlePointerMove(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.type === "move") {
        const dx = (e.clientX - drag.startClientX) / scale;
        const dy = (e.clientY - drag.startClientY) / scale;
        onUpdateElement(drag.id, {
          x: Math.round(Math.max(0, Math.min(A4_WIDTH - 20, drag.origX + dx))),
          y: Math.round(Math.max(0, Math.min(A4_HEIGHT - 16, drag.origY + dy))),
        });
      } else if (drag.type === "resize-e") {
        const dx = (e.clientX - drag.startClientX) / scale;
        onUpdateElement(drag.id, {
          width: Math.round(Math.max(30, Math.min(A4_WIDTH, drag.origW + dx))),
        });
      } else if (drag.type === "resize-se") {
        const dx = (e.clientX - drag.startClientX) / scale;
        const dy = (e.clientY - drag.startClientY) / scale;
        const nextW = Math.round(Math.max(24, Math.min(A4_WIDTH, drag.origW + dx)));
        if (drag.keepAspect && drag.origW > 0) {
          const ratio = drag.origH / drag.origW;
          onUpdateElement(drag.id, {
            width: nextW,
            height: Math.round(Math.max(16, nextW * ratio)),
          });
        } else {
          onUpdateElement(drag.id, {
            width: nextW,
            height: Math.round(Math.max(14, Math.min(A4_HEIGHT, drag.origH + dy))),
          });
        }
      } else if (drag.type === "rotate") {
        const angleRad = Math.atan2(e.clientY - drag.centerClientY, e.clientX - drag.centerClientX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        if (Math.abs(deg) <= 3) deg = 0;
        onUpdateElement(drag.id, { rotation: deg });
      }
    }

    function handlePointerUp() {
      if (dragRef.current) {
        dragRef.current = null;
        onGestureEnd?.();
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [onGestureEnd, onUpdateElement, scale]);

  function startMove(e: React.PointerEvent, el: LetterpadElement) {
    e.stopPropagation();
    onSelect(el.id);
    onGestureStart?.();
    dragRef.current = {
      type: "move",
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
    };
  }

  function startResize(
    e: React.PointerEvent,
    el: LetterpadElement,
    type: "resize-se" | "resize-e"
  ) {
    e.stopPropagation();
    e.preventDefault();
    onGestureStart?.();
    dragRef.current = {
      type,
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: el.width,
      origH: el.height,
      keepAspect: el.kind === "image",
    };
  }

  function startRotate(e: React.PointerEvent, el: LetterpadElement) {
    e.stopPropagation();
    e.preventDefault();
    const sheetRect = sheetRef.current?.getBoundingClientRect();
    if (!sheetRect) return;
    onGestureStart?.();
    const centerClientX = sheetRect.left + (el.x + el.width / 2) * scale;
    const centerClientY = sheetRect.top + (el.y + el.height / 2) * scale;
    dragRef.current = {
      type: "rotate",
      id: el.id,
      centerClientX,
      centerClientY,
    };
  }

  return (
    <div
      ref={wrapperRef}
      onClick={() => onSelect(null)}
      className="rounded-xl border border-[#171c1a]/15 bg-[#e9edf3] p-2 sm:p-4 flex justify-center items-start overflow-hidden"
    >
      <div
        style={{
          width: A4_WIDTH * scale,
          height: A4_HEIGHT * scale,
        }}
        className="relative shrink-0"
      >
        <div
          ref={sheetRef}
          style={{
            width: A4_WIDTH,
            height: A4_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
          className="relative bg-white shadow-[0_6px_28px_rgba(15,23,42,0.16)] overflow-hidden select-none"
        >
          {/* Original anti-copy double border, guilloche ticks & microtext */}
          {layout.showAntiCopyBorder && (
            <svg
              viewBox={`0 0 ${A4_WIDTH} ${A4_HEIGHT}`}
              className="pointer-events-none absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="tick-h-top"
                  x={24}
                  y={24}
                  width="12"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="6" y1="0" x2="10" y2="8" stroke="#8c8c8c" strokeWidth="0.5" />
                </pattern>
                <pattern
                  id="tick-h-bottom"
                  x={24}
                  y={A4_HEIGHT - 32}
                  width="12"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="6" y1="0" x2="10" y2="8" stroke="#8c8c8c" strokeWidth="0.5" />
                </pattern>
                <pattern
                  id="tick-v-left"
                  x={24}
                  y={24}
                  width="8"
                  height="12"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="6" x2="8" y2="10" stroke="#8c8c8c" strokeWidth="0.5" />
                </pattern>
                <pattern
                  id="tick-v-right"
                  x={A4_WIDTH - 32}
                  y={24}
                  width="8"
                  height="12"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="6" x2="8" y2="10" stroke="#8c8c8c" strokeWidth="0.5" />
                </pattern>
              </defs>
              {/* Tick bands between 24pt outer and 32pt inner frames */}
              <rect x={24} y={24} width={A4_WIDTH - 48} height={8} fill="url(#tick-h-top)" />
              <rect
                x={24}
                y={A4_HEIGHT - 32}
                width={A4_WIDTH - 48}
                height={8}
                fill="url(#tick-h-bottom)"
              />
              <rect x={24} y={24} width={8} height={A4_HEIGHT - 48} fill="url(#tick-v-left)" />
              <rect
                x={A4_WIDTH - 32}
                y={24}
                width={8}
                height={A4_HEIGHT - 48}
                fill="url(#tick-v-right)"
              />
              {/* Outer and inner crisp frames */}
              <rect
                x={24}
                y={24}
                width={A4_WIDTH - 48}
                height={A4_HEIGHT - 48}
                fill="none"
                stroke="#404040"
                strokeWidth="1.5"
              />
              <rect
                x={32}
                y={32}
                width={A4_WIDTH - 64}
                height={A4_HEIGHT - 64}
                fill="none"
                stroke="#404040"
                strokeWidth="0.75"
              />
              <text x={40} y={40} fontSize="4.8" fill="#8c8c8c" fontFamily="Helvetica, sans-serif">
                HWMS-8K9P2X4M * PRAMANAM VERIFIED LETTERPAD * HWMS Kerala * HWMS-8K9P2X4M * PRAMANAM
                VERIFIED LETTERPAD * HWMS Kerala
              </text>
              <text
                x={40}
                y={A4_HEIGHT - 36}
                fontSize="4.8"
                fill="#8c8c8c"
                fontFamily="Helvetica, sans-serif"
              >
                HWMS-8K9P2X4M * PRAMANAM VERIFIED LETTERPAD * HWMS Kerala * HWMS-8K9P2X4M * PRAMANAM
                VERIFIED LETTERPAD * HWMS Kerala
              </text>
            </svg>
          )}

          {layout.items.map((el) => {
            if (!el.visible) return null;
            const isSelected = el.id === selectedId;

            return (
              <div
                key={el.id}
                onPointerDown={(e) => startMove(e, el)}
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.kind === "text" ? "auto" : el.height,
                  minHeight: el.kind === "text" ? Math.max(16, el.height) : undefined,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  transformOrigin: "center center",
                }}
                className={`absolute cursor-move group ${
                  isSelected
                    ? "ring-2 ring-[#1a3b8b] ring-offset-1 z-20"
                    : "hover:ring-1 hover:ring-[#1a3b8b]/45 z-10"
                }`}
              >
                {/* Render element visuals */}
                {el.kind === "image" && el.src && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={el.src}
                    alt={el.label}
                    draggable={false}
                    style={{ width: "100%", height: "100%", objectFit: "fill" }}
                    className="pointer-events-none block"
                  />
                )}

                {el.kind === "divider" && (
                  <div className="w-full h-full flex items-center pointer-events-none">
                    <div
                      style={{
                        height: Math.max(1, el.thickness ?? 2.2),
                        backgroundColor: el.color || "#08247a",
                      }}
                      className="w-full"
                    />
                  </div>
                )}

                {el.kind === "text" && (
                  <div
                    style={{
                      fontSize: `${el.fontSize ?? 11}px`,
                      lineHeight: 1.38,
                      fontWeight: el.bold ? 700 : 400,
                      textDecoration: el.underline ? "underline" : "none",
                      textAlign: el.align ?? "left",
                      color: el.color || "#0f172a",
                      fontFamily: "Helvetica, Arial, sans-serif",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                    className="pointer-events-none"
                  >
                    {el.text || el.label}
                  </div>
                )}

                {el.kind === "shop_details" && (
                  <div
                    style={{
                      fontSize: `${el.fontSize ?? 10.8}px`,
                      lineHeight: 1.48,
                      color: el.color || "#0f172a",
                      fontFamily: "Helvetica, Arial, sans-serif",
                    }}
                    className="pointer-events-none space-y-[3px]"
                  >
                    {[
                      ["Shop / Establishment Name", "Sample Poultry Traders"],
                      ["Owner / Proprietor Name", "Sample Proprietor"],
                      ["Address", "Building 14/220, Market Road"],
                      ["Ward / Building No", "Star Junction"],
                      ["District", defaultDistrict || "Select District"],
                    ].map(([lbl, val]) => (
                      <div key={lbl} className="flex">
                        <span
                          style={{ width: Math.min(178, el.width * 0.37) }}
                          className="shrink-0"
                        >
                          {lbl}
                        </span>
                        <span className="w-3 shrink-0">:</span>
                        <span className="font-bold truncate">{val}</span>
                      </div>
                    ))}
                  </div>
                )}

                {el.kind === "validity_row" && (
                  <div
                    style={{
                      fontSize: `${el.fontSize ?? 10.8}px`,
                      color: el.color || "#0f172a",
                      fontFamily: "Helvetica, Arial, sans-serif",
                    }}
                    className="pointer-events-none flex items-center justify-between gap-4"
                  >
                    <div className="flex items-baseline gap-1.5 flex-1">
                      <span className="shrink-0">Valid From :</span>
                      <span className="flex-1 border-b border-current text-center font-bold">
                        19/12/2026
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5 flex-1">
                      <span className="shrink-0">Valid Until :</span>
                      <span className="flex-1 border-b border-current text-center font-bold">
                        19/12/2027
                      </span>
                    </div>
                  </div>
                )}

                {el.kind === "qr_block" && (
                  <div className="pointer-events-none w-full h-full flex flex-col items-center justify-start">
                    {sampleQrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sampleQrDataUrl}
                        alt="Sample QR"
                        style={{
                          width: Math.max(48, Math.min(el.width, el.height - 34)),
                          height: Math.max(48, Math.min(el.width, el.height - 34)),
                        }}
                      />
                    ) : (
                      <div className="w-24 h-24 border-2 border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-500">
                        QR
                      </div>
                    )}
                    <span
                      style={{ fontSize: `${el.fontSize ?? 10}px`, color: el.color || "#0f172a" }}
                      className="font-mono font-bold mt-1"
                    >
                      HWMS-8K9P2X4M
                    </span>
                    <span
                      style={{ fontSize: `${Math.max(6, (el.fontSize ?? 10) - 2.8)}px` }}
                      className="text-slate-600"
                    >
                      hwms.in/verify/HWMS-8K9P2X4M
                    </span>
                  </div>
                )}

                {/* Selection handles (Rotation + Resize) */}
                {isSelected && (
                  <>
                    <button
                      type="button"
                      title="Drag to rotate"
                      onPointerDown={(e) => startRotate(e, el)}
                      className="absolute -top-7 left-1/2 -translate-x-1/2 h-5 w-5 rounded-full bg-white border-2 border-[#1a3b8b] text-[#1a3b8b] shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>

                    <div
                      title="Drag to resize width"
                      onPointerDown={(e) => startResize(e, el, "resize-e")}
                      className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-3.5 w-2 rounded-sm bg-white border-2 border-[#1a3b8b] cursor-ew-resize"
                    />

                    <div
                      title="Drag corner to resize"
                      onPointerDown={(e) => startResize(e, el, "resize-se")}
                      className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-sm bg-white border-2 border-[#1a3b8b] cursor-nwse-resize"
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
