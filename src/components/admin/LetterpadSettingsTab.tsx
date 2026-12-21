"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Eye,
  EyeOff,
  FileDown,
  ImagePlus,
  Loader2,
  MoveHorizontal,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { invalidateCache } from "@/lib/cache/client-cache";
import { DEFAULT_LETTERPAD_SETTINGS } from "@/config/samithi";
import { generateShopLetterpadPdf } from "@/lib/pdf/letterpad";
import {
  A4_WIDTH,
  compressUploadedImage,
  createDefaultLetterpadLayout,
  resolveLetterpadLayout,
} from "@/lib/pdf/letterpad-layout";
import { addDaysIsoDate, getTodayInIst } from "@/lib/domain/status";
import { LetterpadCanvas } from "@/components/admin/LetterpadCanvas";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  LetterpadElement,
  LetterpadLayoutConfig,
  LetterpadSettings,
  ShopWithStatus,
} from "@/types/database";

const PRESET_COLORS = ["#0f172a", "#08247a", "#146c38", "#991b1b", "#4b5563"];
const MAX_HISTORY = 60;

interface StudioSnapshot {
  layout: LetterpadLayoutConfig;
  defaultDistrict: string;
}

interface HistoryState {
  past: StudioSnapshot[];
  present: StudioSnapshot;
  future: StudioSnapshot[];
}

function buildSettingsPayload(
  layout: LetterpadLayoutConfig,
  defaultDistrict: string
): LetterpadSettings {
  const byId = new Map(layout.items.map((el) => [el.id, el]));
  return {
    phones: byId.get("phones")?.text ?? DEFAULT_LETTERPAD_SETTINGS.phones,
    contact_line: byId.get("contact_line")?.text ?? DEFAULT_LETTERPAD_SETTINGS.contact_line,
    heading: byId.get("heading")?.text ?? DEFAULT_LETTERPAD_SETTINGS.heading,
    opening_line: byId.get("opening_line")?.text ?? DEFAULT_LETTERPAD_SETTINGS.opening_line,
    closing_paragraph:
      byId.get("closing_paragraph")?.text ?? DEFAULT_LETTERPAD_SETTINGS.closing_paragraph,
    pcb_consent_line: byId.get("pcb_consent")?.text ?? DEFAULT_LETTERPAD_SETTINGS.pcb_consent_line,
    default_district: defaultDistrict.trim() || DEFAULT_LETTERPAD_SETTINGS.default_district,
    signatory_label: byId.get("signatory")?.text ?? DEFAULT_LETTERPAD_SETTINGS.signatory_label,
    layout_json: layout,
  };
}

export function LetterpadSettingsTab() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<StudioSnapshot | null>(null);

  const [history, setHistory] = useState<HistoryState>(() => {
    const initial: StudioSnapshot = {
      layout: createDefaultLetterpadLayout(DEFAULT_LETTERPAD_SETTINGS),
      defaultDistrict: DEFAULT_LETTERPAD_SETTINGS.default_district,
    };
    return { past: [], present: initial, future: [] };
  });
  const [selectedId, setSelectedId] = useState<string | null>("heading");
  const [sampleQrDataUrl, setSampleQrDataUrl] = useState<string | null>(null);

  const { layout, defaultDistrict } = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const dirty = savedSnapshot !== null ? history.present !== savedSnapshot : canUndo;

  const presentRef = useRef<StudioSnapshot>(history.present);
  const gestureBeforeRef = useRef<StudioSnapshot | null>(null);
  const typingCoalesceRef = useRef<number>(0);

  useEffect(() => {
    presentRef.current = history.present;
  }, [history.present]);

  const addImageInputRef = useRef<HTMLInputElement>(null);
  const replaceImageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [qrUrl, dbResult] = await Promise.all([
          QRCode.toDataURL("https://hwms.in/verify/HWMS-8K9P2X4M", {
            errorCorrectionLevel: "H",
            margin: 1,
            width: 220,
          }),
          createClient()
            .from("letterpad_settings")
            .select(
              "phones, contact_line, heading, opening_line, closing_paragraph, pcb_consent_line, default_district, signatory_label, layout_json"
            )
            .eq("id", 1)
            .maybeSingle(),
        ]);

        if (cancelled) return;
        setSampleQrDataUrl(qrUrl);

        if (dbResult.error) {
          if (
            dbResult.error.message.includes("letterpad_settings") ||
            dbResult.error.message.includes("layout_json") ||
            dbResult.error.code === "42P01" ||
            dbResult.error.code === "42703"
          ) {
            setTableMissing(true);
          } else {
            showToast(dbResult.error.message, "error");
          }
          return;
        }

        if (dbResult.data) {
          const loaded: LetterpadSettings = {
            phones: dbResult.data.phones || DEFAULT_LETTERPAD_SETTINGS.phones,
            contact_line: dbResult.data.contact_line || DEFAULT_LETTERPAD_SETTINGS.contact_line,
            heading: dbResult.data.heading || DEFAULT_LETTERPAD_SETTINGS.heading,
            opening_line: dbResult.data.opening_line || DEFAULT_LETTERPAD_SETTINGS.opening_line,
            closing_paragraph:
              dbResult.data.closing_paragraph || DEFAULT_LETTERPAD_SETTINGS.closing_paragraph,
            pcb_consent_line:
              dbResult.data.pcb_consent_line || DEFAULT_LETTERPAD_SETTINGS.pcb_consent_line,
            default_district:
              dbResult.data.default_district || DEFAULT_LETTERPAD_SETTINGS.default_district,
            signatory_label:
              dbResult.data.signatory_label || DEFAULT_LETTERPAD_SETTINGS.signatory_label,
            layout_json: (dbResult.data.layout_json as LetterpadLayoutConfig | null) ?? null,
          };
          const loadedSnap: StudioSnapshot = {
            layout: resolveLetterpadLayout(loaded),
            defaultDistrict: loaded.default_district,
          };
          setHistory({ past: [], present: loadedSnap, future: [] });
          setSavedSnapshot(loadedSnap);
        } else {
          setSavedSnapshot(presentRef.current);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const selectedElement = layout.items.find((el) => el.id === selectedId) ?? null;

  const applyChange = useCallback(
    (
      updater: (prev: StudioSnapshot) => StudioSnapshot,
      mode: "discrete" | "coalesce" | "live" = "discrete"
    ) => {
      const now = Date.now();
      const isCoalescedTyping = mode === "coalesce" && now - typingCoalesceRef.current <= 450;
      if (mode === "coalesce") {
        typingCoalesceRef.current = now;
      } else {
        typingCoalesceRef.current = 0;
      }

      setHistory((prev) => {
        const nextPresent = updater(prev.present);
        if (nextPresent === prev.present) return prev;
        if (mode === "live" || isCoalescedTyping) {
          return { ...prev, present: nextPresent, future: mode === "live" ? prev.future : [] };
        }
        const nextPast = [...prev.past, prev.present].slice(-MAX_HISTORY);
        return { past: nextPast, present: nextPresent, future: [] };
      });
    },
    []
  );

  const handleGestureStart = useCallback(() => {
    typingCoalesceRef.current = 0;
    gestureBeforeRef.current = presentRef.current;
  }, []);

  const handleGestureEnd = useCallback(() => {
    const before = gestureBeforeRef.current;
    gestureBeforeRef.current = null;
    if (!before || before === presentRef.current) return;
    setHistory((prev) => ({
      past: [...prev.past, before].slice(-MAX_HISTORY),
      present: prev.present,
      future: [],
    }));
  }, []);

  const handleUndo = useCallback(() => {
    typingCoalesceRef.current = 0;
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    typingCoalesceRef.current = 0;
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const [next, ...restFuture] = prev.future;
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: restFuture,
      };
    });
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const updateElement = useCallback(
    (
      id: string,
      patch: Partial<LetterpadElement>,
      mode: "discrete" | "coalesce" | "live" = "discrete"
    ) => {
      applyChange(
        (prev) => ({
          ...prev,
          layout: {
            ...prev.layout,
            items: prev.layout.items.map((el) => (el.id === id ? { ...el, ...patch } : el)),
          },
        }),
        mode
      );
    },
    [applyChange]
  );

  const handleCanvasUpdateElement = useCallback(
    (id: string, patch: Partial<LetterpadElement>) => {
      updateElement(id, patch, "live");
    },
    [updateElement]
  );

  function handleAddText() {
    const id = `custom_text_${Date.now()}`;
    const newEl: LetterpadElement = {
      id,
      kind: "text",
      label: "Custom text",
      x: 165,
      y: 560,
      width: 260,
      height: 24,
      rotation: 0,
      visible: true,
      locked: false,
      text: "Custom note or notice",
      fontSize: 11,
      bold: false,
      underline: false,
      align: "left",
      color: "#0f172a",
    };
    applyChange((prev) => ({
      ...prev,
      layout: { ...prev.layout, items: [...prev.layout.items, newEl] },
    }));
    setSelectedId(id);
  }

  async function handleUploadNewImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { src, width, height } = await compressUploadedImage(file);
      const displayW = Math.min(180, Math.max(70, Math.round(width * 0.3)));
      const displayH = Math.max(24, Math.round((displayW * height) / width));
      const id = `custom_image_${Date.now()}`;
      const newEl: LetterpadElement = {
        id,
        kind: "image",
        label: file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "Uploaded image",
        x: Math.round((A4_WIDTH - displayW) / 2),
        y: 560,
        width: displayW,
        height: displayH,
        rotation: 0,
        visible: true,
        locked: false,
        src,
      };
      applyChange((prev) => ({
        ...prev,
        layout: { ...prev.layout, items: [...prev.layout.items, newEl] },
      }));
      setSelectedId(id);
      showToast("Image added to letterpad canvas.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load image.", "error");
    }
  }

  async function handleReplaceSelectedImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedElement || selectedElement.kind !== "image") return;
    try {
      const { src, width, height } = await compressUploadedImage(file);
      const nextH = Math.max(20, Math.round((selectedElement.width * height) / width));
      updateElement(selectedElement.id, { src, height: nextH });
      showToast(`Replaced image for "${selectedElement.label}".`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to replace image.", "error");
    }
  }

  function moveLayer(id: string, delta: -1 | 1) {
    applyChange((prev) => {
      const idx = prev.layout.items.findIndex((el) => el.id === id);
      if (idx === -1) return prev;
      const target = idx + delta;
      if (target < 0 || target >= prev.layout.items.length) return prev;
      const next = [...prev.layout.items];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, layout: { ...prev.layout, items: next } };
    });
  }

  function deleteElement(id: string) {
    applyChange((prev) => ({
      ...prev,
      layout: { ...prev.layout, items: prev.layout.items.filter((el) => el.id !== id) },
    }));
    if (selectedId === id) setSelectedId(null);
  }

  function handleResetDefaults() {
    const target: StudioSnapshot =
      savedSnapshot ?? {
        layout: createDefaultLetterpadLayout(DEFAULT_LETTERPAD_SETTINGS),
        defaultDistrict: DEFAULT_LETTERPAD_SETTINGS.default_district,
      };
    applyChange(() => target);
    if (selectedId && !target.layout.items.some((el) => el.id === selectedId)) {
      setSelectedId(target.layout.items[0]?.id ?? null);
    }
    showToast("Reverted canvas to your last saved design.", "success");
  }

  async function handleSave() {
    setSaving(true);
    try {
      const snapshotToSave = history.present;
      const payload = buildSettingsPayload(snapshotToSave.layout, snapshotToSave.defaultDistrict);
      const supabase = createClient();
      const { error } = await supabase
        .from("letterpad_settings")
        .upsert({ id: 1, ...payload }, { onConflict: "id" });

      if (error) {
        if (
          error.message.includes("letterpad_settings") ||
          error.message.includes("layout_json") ||
          error.code === "42P01" ||
          error.code === "42703"
        ) {
          setTableMissing(true);
          showToast(
            "Run supabase/migrations/202612170007_letterpad_studio.sql in Supabase SQL Editor first.",
            "error"
          );
          return;
        }
        showToast(error.message, "error");
        return;
      }

      invalidateCache("letterpad_settings");
      setSavedSnapshot(snapshotToSave);
      showToast("Saved letterpad design for all staff PDF downloads.", "success");
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewPdf() {
    setPreviewing(true);
    try {
      const today = getTodayInIst();
      const sampleShop: ShopWithStatus = {
        id: "00000000-0000-0000-0000-000000000000",
        uid: "HWMS-8K9P2X4M",
        shop_name: "Sample Poultry Traders",
        owner_name: "Sample Proprietor",
        phone: "9849516290",
        address: "Building 14/220, Market Road",
        ward: "Star Junction",
        issue_date: today,
        valid_until: addDaysIsoDate(today, 365),
        status: "active",
        computed_status: "active",
        revoked_reason: null,
        revoked_at: null,
        created_by: "admin",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        scan_count: 0,
        last_scanned_at: null,
      };

      const settings = buildSettingsPayload(layout, defaultDistrict);
      const pdfBytes = await generateShopLetterpadPdf(sampleShop, settings);
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "HWMS-letterpad-preview.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Downloaded A4 PDF preview matching your canvas.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate preview PDF.", "error");
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="space-y-4">
      {tableMissing && (
        <div
          role="alert"
          className="rounded-xl border border-[#d97706]/35 bg-[#fffbeb] p-4 text-sm text-[#92400e] flex gap-3"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="font-semibold">Run SQL upgrade in Supabase to save Studio designs</p>
            <p className="text-xs leading-relaxed">
              Run{" "}
              <code className="font-mono">
                supabase/migrations/202612170007_letterpad_studio.sql
              </code>{" "}
              in your Supabase SQL Editor to enable saving custom text, uploaded seals, placement,
              size, rotation, and district settings.
            </p>
          </div>
        </div>
      )}

      {/* Top Studio Bar */}
      <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddText}
              disabled={loading}
              className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-semibold text-[#171c1a] hover:bg-[#f1f5f9] cursor-pointer disabled:opacity-50"
            >
              <Type className="h-3.5 w-3.5 text-[#1a3b8b]" />
              <span>Add text</span>
            </button>

            <button
              type="button"
              onClick={() => addImageInputRef.current?.click()}
              disabled={loading}
              className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-semibold text-[#171c1a] hover:bg-[#f1f5f9] cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[#1a3b8b]" />
              <span>Upload image / seal</span>
            </button>
            <input
              ref={addImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadNewImage}
              className="hidden"
            />
            <input
              ref={replaceImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleReplaceSelectedImage}
              className="hidden"
            />

            <label className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e] cursor-pointer">
              <input
                type="checkbox"
                checked={layout.showAntiCopyBorder}
                onChange={(e) => {
                  const checked = e.target.checked;
                  applyChange((prev) => ({
                    ...prev,
                    layout: { ...prev.layout, showAntiCopyBorder: checked },
                  }));
                }}
                className="accent-[#1a3b8b]"
              />
              <span>Anti-copy border</span>
            </label>

            <div className="inline-flex items-center rounded-lg border border-[#171c1a]/15 bg-white overflow-hidden">
              <button
                type="button"
                onClick={handleUndo}
                disabled={loading || !canUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo (Ctrl+Z)"
                className="h-9 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#171c1a] hover:bg-[#f1f5f9] disabled:opacity-40 cursor-pointer border-r border-[#171c1a]/10"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={loading || !canRedo}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo (Ctrl+Shift+Z)"
                className="h-9 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#171c1a] hover:bg-[#f1f5f9] disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={loading || saving || !dirty}
              title="Revert unsaved changes to last saved design"
              className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-medium text-[#4a524e] hover:bg-[#f1f5f9] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handlePreviewPdf}
              disabled={loading || previewing}
              className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-semibold text-[#171c1a] hover:bg-[#f1f5f9] cursor-pointer disabled:opacity-50"
            >
              {previewing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-[#1a3b8b]" />
              )}
              <span>{previewing ? "Rendering..." : "Preview PDF"}</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={loading || saving || !dirty}
              className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#1a3b8b] px-4 text-xs font-semibold text-white hover:bg-[#112966] cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? "Saving..." : dirty ? "Save design" : "Saved"}</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-[#171c1a]/10">
          <p className="text-xs text-[#69726d]">
            Click any text, logo, seal, or QR on the A4 sheet to drag, resize, rotate, or replace
            it.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#171c1a]/10 bg-white p-10 text-center text-sm text-[#69726d]">
          Loading A4 Letterpad Studio...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          {/* Interactive A4 Canvas */}
          <LetterpadCanvas
            layout={layout}
            defaultDistrict={defaultDistrict}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onUpdateElement={handleCanvasUpdateElement}
            onGestureStart={handleGestureStart}
            onGestureEnd={handleGestureEnd}
            sampleQrDataUrl={sampleQrDataUrl}
          />

          {/* Right Panel: Inspector + Layers */}
          <div className="space-y-4">
            {/* Element Inspector */}
            <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 space-y-4">
              {selectedElement ? (
                <>
                  <div className="flex items-center justify-between gap-2 border-b border-[#171c1a]/10 pb-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-[#69726d] font-semibold">
                        Selected element
                      </p>
                      <h3 className="text-sm font-semibold text-[#171c1a] truncate">
                        {selectedElement.label}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Center horizontally"
                        onClick={() =>
                          updateElement(selectedElement.id, {
                            x: Math.round((A4_WIDTH - selectedElement.width) / 2),
                          })
                        }
                        className="h-8 w-8 rounded-md border border-[#171c1a]/15 flex items-center justify-center text-[#4a524e] hover:bg-[#f1f5f9] cursor-pointer"
                      >
                        <MoveHorizontal className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={selectedElement.visible ? "Hide element" : "Show element"}
                        onClick={() =>
                          updateElement(selectedElement.id, { visible: !selectedElement.visible })
                        }
                        className="h-8 w-8 rounded-md border border-[#171c1a]/15 flex items-center justify-center text-[#4a524e] hover:bg-[#f1f5f9] cursor-pointer"
                      >
                        {selectedElement.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Delete element"
                        aria-label={`Delete ${selectedElement.label}`}
                        onClick={() => deleteElement(selectedElement.id)}
                        className="h-8 w-8 rounded-md border border-[#dc2626]/25 bg-[#fef2f2] flex items-center justify-center text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Text Editor */}
                  {selectedElement.kind === "text" && (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="el-text"
                          className="block text-xs font-medium text-[#4a524e] mb-1"
                        >
                          Text content
                        </label>
                        <textarea
                          id="el-text"
                          rows={3}
                          value={selectedElement.text ?? ""}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { text: e.target.value }, "coalesce")
                          }
                          className="w-full rounded-lg border border-[#171c1a]/15 p-2.5 text-xs text-[#171c1a] focus:border-[#1a3b8b] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, { bold: !selectedElement.bold })
                          }
                          className={`h-8 w-8 rounded-md border flex items-center justify-center cursor-pointer ${
                            selectedElement.bold
                              ? "border-[#1a3b8b] bg-[#eef2ff] text-[#1a3b8b]"
                              : "border-[#171c1a]/15 text-[#4a524e]"
                          }`}
                          title="Bold"
                        >
                          <Bold className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, {
                              underline: !selectedElement.underline,
                            })
                          }
                          className={`h-8 w-8 rounded-md border flex items-center justify-center cursor-pointer ${
                            selectedElement.underline
                              ? "border-[#1a3b8b] bg-[#eef2ff] text-[#1a3b8b]"
                              : "border-[#171c1a]/15 text-[#4a524e]"
                          }`}
                          title="Underline"
                        >
                          <Underline className="h-3.5 w-3.5" />
                        </button>

                        {(["left", "center", "right"] as const).map((alignOpt) => {
                          const Icon =
                            alignOpt === "left"
                              ? AlignLeft
                              : alignOpt === "center"
                                ? AlignCenter
                                : AlignRight;
                          return (
                            <button
                              key={alignOpt}
                              type="button"
                              onClick={() => updateElement(selectedElement.id, { align: alignOpt })}
                              className={`h-8 w-8 rounded-md border flex items-center justify-center cursor-pointer ${
                                (selectedElement.align ?? "left") === alignOpt
                                  ? "border-[#1a3b8b] bg-[#eef2ff] text-[#1a3b8b]"
                                  : "border-[#171c1a]/15 text-[#4a524e]"
                              }`}
                              title={`Align ${alignOpt}`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}

                        <div className="flex items-center gap-1 ml-auto">
                          <label htmlFor="el-font-size" className="text-[11px] text-[#4a524e]">
                            Size
                          </label>
                          <input
                            id="el-font-size"
                            type="number"
                            min={6}
                            max={36}
                            step={0.5}
                            value={selectedElement.fontSize ?? 11}
                            onChange={(e) =>
                              updateElement(
                                selectedElement.id,
                                {
                                  fontSize: Number(e.target.value) || 11,
                                },
                                "coalesce"
                              )
                            }
                            className="w-14 h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Image Replace */}
                  {selectedElement.kind === "image" && (
                    <div className="flex items-center gap-3 rounded-lg border border-[#171c1a]/10 bg-[#f8fafc] p-2.5">
                      {selectedElement.src && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selectedElement.src}
                          alt={selectedElement.label}
                          className="h-12 w-12 rounded border border-[#171c1a]/10 bg-white object-contain p-0.5 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => replaceImageInputRef.current?.click()}
                          className="h-8 w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[#1a3b8b] bg-white px-2.5 text-xs font-semibold text-[#1a3b8b] hover:bg-[#eef2ff] cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Replace image / seal</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Block Font Size */}
                  {(selectedElement.kind === "shop_details" ||
                    selectedElement.kind === "validity_row" ||
                    selectedElement.kind === "qr_block") && (
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="dyn-font-size" className="text-xs font-medium text-[#4a524e]">
                        {selectedElement.kind === "qr_block" ? "UID label size" : "Font size"}
                      </label>
                      <input
                        id="dyn-font-size"
                        type="number"
                        min={7}
                        max={20}
                        step={0.5}
                        value={selectedElement.fontSize ?? 10.8}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              fontSize: Number(e.target.value) || 10.8,
                            },
                            "coalesce"
                          )
                        }
                        className="w-20 h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                  )}

                  {/* Divider thickness */}
                  {selectedElement.kind === "divider" && (
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="div-thick" className="text-xs font-medium text-[#4a524e]">
                        Line thickness
                      </label>
                      <input
                        id="div-thick"
                        type="number"
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={selectedElement.thickness ?? 2.2}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              thickness: Number(e.target.value) || 2,
                            },
                            "coalesce"
                          )
                        }
                        className="w-20 h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                  )}

                  {/* Color Picker */}
                  {selectedElement.kind !== "image" && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#4a524e]">Color</span>
                      <div className="flex items-center gap-1.5">
                        {PRESET_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateElement(selectedElement.id, { color: hex })}
                            style={{ backgroundColor: hex }}
                            className={`h-5 w-5 rounded-full border cursor-pointer ${
                              (selectedElement.color || "#0f172a").toLowerCase() === hex
                                ? "ring-2 ring-[#1a3b8b] ring-offset-1 border-white"
                                : "border-[#171c1a]/20"
                            }`}
                            aria-label={`Color ${hex}`}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedElement.color || "#0f172a"}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { color: e.target.value }, "coalesce")
                          }
                          className="h-6 w-7 rounded border border-[#171c1a]/15 cursor-pointer"
                          aria-label="Custom color"
                        />
                      </div>
                    </div>
                  )}

                  {/* Placement, Size & Rotation */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#171c1a]/10">
                    <div>
                      <label className="block text-[11px] text-[#69726d] mb-0.5">X (pt)</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.x)}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { x: Number(e.target.value) || 0 },
                            "coalesce"
                          )
                        }
                        className="w-full h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#69726d] mb-0.5">Y (pt)</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.y)}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { y: Number(e.target.value) || 0 },
                            "coalesce"
                          )
                        }
                        className="w-full h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#69726d] mb-0.5">Width</label>
                      <input
                        type="number"
                        min={16}
                        max={A4_WIDTH}
                        value={Math.round(selectedElement.width)}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              width: Math.max(16, Number(e.target.value) || 100),
                            },
                            "coalesce"
                          )
                        }
                        className="w-full h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#69726d] mb-0.5">Height</label>
                      <input
                        type="number"
                        min={4}
                        max={840}
                        value={Math.round(selectedElement.height)}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              height: Math.max(4, Number(e.target.value) || 24),
                            },
                            "coalesce"
                          )
                        }
                        className="w-full h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#69726d] mb-1">
                      <span>Rotation ({selectedElement.rotation || 0}°)</span>
                      <button
                        type="button"
                        onClick={() => updateElement(selectedElement.id, { rotation: 0 })}
                        className="text-[#1a3b8b] hover:underline cursor-pointer"
                      >
                        Reset 0°
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedElement.rotation || 0}
                        onPointerDown={handleGestureStart}
                        onPointerUp={handleGestureEnd}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { rotation: Number(e.target.value) },
                            "live"
                          )
                        }
                        className="flex-1 accent-[#1a3b8b]"
                      />
                      <input
                        type="number"
                        min={-180}
                        max={180}
                        value={selectedElement.rotation || 0}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              rotation: Math.max(-180, Math.min(180, Number(e.target.value) || 0)),
                            },
                            "coalesce"
                          )
                        }
                        className="w-16 h-8 rounded-md border border-[#171c1a]/15 px-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#171c1a]/10">
                    <span className="text-xs text-[#69726d]">Layer order</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveLayer(selectedElement.id, -1)}
                        className="h-7 px-2 rounded border border-[#171c1a]/15 text-xs text-[#4a524e] hover:bg-[#f1f5f9] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" /> Back
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLayer(selectedElement.id, 1)}
                        className="h-7 px-2 rounded border border-[#171c1a]/15 text-xs text-[#4a524e] hover:bg-[#f1f5f9] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" /> Front
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#69726d] py-2">
                  Click any element on the A4 letterpad or select a layer below to edit text,
                  replace images, move, resize, or rotate.
                </p>
              )}
            </div>

            {/* Layers List */}
            <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 space-y-2">
              <p className="text-xs font-semibold text-[#4a524e] uppercase tracking-wider">
                Layers ({layout.items.length})
              </p>
              <div className="max-h-64 overflow-y-auto divide-y divide-[#171c1a]/8">
                {[...layout.items].reverse().map((el) => (
                  <div
                    key={el.id}
                    className={`flex items-center justify-between gap-2 py-1.5 px-2 rounded-md cursor-pointer text-xs ${
                      el.id === selectedId
                        ? "bg-[#eef2ff] text-[#1a3b8b] font-semibold"
                        : "hover:bg-[#f8fafc] text-[#171c1a]"
                    }`}
                    onClick={() => setSelectedId(el.id)}
                  >
                    <span className="truncate">{el.label}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateElement(el.id, { visible: !el.visible });
                        }}
                        className="text-[#69726d] hover:text-[#171c1a] p-1 cursor-pointer"
                        title={el.visible ? "Hide" : "Show"}
                      >
                        {el.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 opacity-50" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteElement(el.id);
                        }}
                        className="text-[#991b1b]/70 hover:text-[#991b1b] p-1 cursor-pointer"
                        title={`Delete ${el.label}`}
                        aria-label={`Delete ${el.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
