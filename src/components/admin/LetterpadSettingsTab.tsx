"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Loader2, Save, RotateCcw, FileDown, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_LETTERPAD_SETTINGS } from "@/config/samathi";
import { letterpadSettingsSchema, type LetterpadSettingsInput } from "@/lib/domain/validation";
import { generateShopLetterpadPdf } from "@/lib/pdf/letterpad";
import { getTodayInIst, addDaysIsoDate } from "@/lib/domain/status";
import { useToast } from "@/components/ui/ToastProvider";
import type { ShopWithStatus } from "@/types/database";

export function LetterpadSettingsTab() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<LetterpadSettingsInput>({
    resolver: zodResolver(letterpadSettingsSchema),
    defaultValues: DEFAULT_LETTERPAD_SETTINGS,
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("letterpad_settings")
          .select(
            "phones, heading, opening_line, closing_paragraph, pcb_consent_line, default_district, signatory_label"
          )
          .eq("id", 1)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          if (error.message.includes("letterpad_settings") || error.code === "42P01") {
            setTableMissing(true);
          } else {
            showToast(error.message, "error");
          }
          reset(DEFAULT_LETTERPAD_SETTINGS);
          return;
        }

        if (data) {
          reset({
            phones: data.phones,
            heading: data.heading,
            opening_line: data.opening_line,
            closing_paragraph: data.closing_paragraph,
            pcb_consent_line: data.pcb_consent_line,
            default_district: data.default_district,
            signatory_label: data.signatory_label,
          });
        } else {
          reset(DEFAULT_LETTERPAD_SETTINGS);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reset, showToast]);

  async function onSave(values: LetterpadSettingsInput) {
    const supabase = createClient();
    const { error } = await supabase
      .from("letterpad_settings")
      .upsert({ id: 1, ...values }, { onConflict: "id" });

    if (error) {
      if (error.message.includes("letterpad_settings") || error.code === "42P01") {
        setTableMissing(true);
        showToast(
          "Run the 202612170006_letterpad_settings.sql migration in Supabase first.",
          "error"
        );
        return;
      }
      showToast(error.message, "error");
      return;
    }

    reset(values);
    showToast("Letterpad template updated for all future PDF downloads.", "success");
  }

  async function handlePreviewPdf() {
    setPreviewing(true);
    try {
      const today = getTodayInIst();
      const sampleShop: ShopWithStatus = {
        id: "00000000-0000-0000-0000-000000000000",
        uid: "HWMS-8K9P2X4M",
        shop_name: "Sample Poultry & Fresh Meat",
        owner_name: "Sample Proprietor",
        phone: "9876543210",
        address: "Building No. 14/220, Market Road",
        ward: "Star Junction, Kottayam",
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

      const pdfBytes = await generateShopLetterpadPdf(sampleShop, getValues());
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "HWMS-letterpad-preview.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Downloaded sample A4 preview PDF.", "success");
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
            <p className="font-semibold">Database table not set up yet</p>
            <p className="text-xs leading-relaxed">
              Run{" "}
              <code className="font-mono">
                supabase/migrations/202612170006_letterpad_settings.sql
              </code>{" "}
              in your Supabase SQL Editor to enable saving custom letterpad text. Until then, PDFs
              use the built-in defaults.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSave)}
        className="rounded-xl border border-[#171c1a]/10 bg-white p-5 sm:p-6 space-y-5"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171c1a]/10 pb-3">
          <div>
            <h2 className="text-base font-medium text-[#171c1a] flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#4a524e]" strokeWidth={1.5} />
              Letterpad content template
            </h2>
            <p className="text-xs text-[#69726d] mt-0.5">
              Changes apply immediately to every A4 PDF letterpad downloaded by staff.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePreviewPdf}
            disabled={previewing || loading}
            className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-medium text-[#171c1a] hover:bg-[#f1f5f9] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {previewing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-[#1a3b8b]" />
            )}
            <span>{previewing ? "Generating..." : "Preview sample PDF"}</span>
          </button>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            <div className="h-10 rounded-lg bg-[#f8fafc]" />
            <div className="h-10 rounded-lg bg-[#f8fafc]" />
            <div className="h-24 rounded-lg bg-[#f8fafc]" />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lp-phones" className="block text-xs font-medium text-[#4a524e] mb-1">
                Header phone numbers
              </label>
              <input
                id="lp-phones"
                type="text"
                {...register("phones")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.phones && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.phones.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="lp-heading" className="block text-xs font-medium text-[#4a524e] mb-1">
                Document heading
              </label>
              <input
                id="lp-heading"
                type="text"
                {...register("heading")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.heading && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.heading.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="lp-opening" className="block text-xs font-medium text-[#4a524e] mb-1">
                Opening confirmation line (above shop details)
              </label>
              <input
                id="lp-opening"
                type="text"
                {...register("opening_line")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.opening_line && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.opening_line.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="lp-closing" className="block text-xs font-medium text-[#4a524e] mb-1">
                Clearance body paragraph (below shop details)
              </label>
              <textarea
                id="lp-closing"
                rows={3}
                {...register("closing_paragraph")}
                className="w-full rounded-lg border border-[#171c1a]/15 p-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.closing_paragraph && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.closing_paragraph.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="lp-pcb" className="block text-xs font-medium text-[#4a524e] mb-1">
                PCB consent line
              </label>
              <input
                id="lp-pcb"
                type="text"
                {...register("pcb_consent_line")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.pcb_consent_line && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.pcb_consent_line.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="lp-district"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                Default district
              </label>
              <input
                id="lp-district"
                type="text"
                {...register("default_district")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.default_district && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.default_district.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="lp-signatory"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                Signatory label (below stamp)
              </label>
              <input
                id="lp-signatory"
                type="text"
                {...register("signatory_label")}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
              {errors.signatory_label && (
                <p className="mt-1 text-xs text-[#991b1b]">{errors.signatory_label.message}</p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#171c1a]/10">
          <button
            type="button"
            disabled={loading || isSubmitting}
            onClick={() => reset(DEFAULT_LETTERPAD_SETTINGS, { keepDefaultValues: true })}
            className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-4 text-sm font-medium text-[#4a524e] hover:bg-[#f1f5f9] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
            <span>Reset defaults</span>
          </button>

          <button
            type="submit"
            disabled={loading || isSubmitting || !isDirty}
            className="h-10 inline-flex items-center gap-2 rounded-lg bg-[#1a3b8b] px-5 text-sm font-medium text-white hover:bg-[#112966] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{isSubmitting ? "Saving..." : "Save template"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
