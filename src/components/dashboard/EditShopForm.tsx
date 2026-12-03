"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, ArrowLeft, Lock, ExternalLink, ShieldBan, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateShopSchema, type UpdateShopInput } from "@/lib/domain/validation";
import { formatDateIndian } from "@/lib/domain/status";
import type { ShopWithStatus, StaffRole } from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { ConfirmDialog } from "./ConfirmDialog";
import { DownloadLetterpadButton } from "@/components/pdf/DownloadLetterpadButton";
import { useToast } from "@/components/ui/ToastProvider";

interface EditShopFormProps {
  shop: ShopWithStatus;
  staffRole: StaffRole;
}

export function EditShopForm({ shop: initialShop, staffRole }: EditShopFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [shop, setShop] = useState<ShopWithStatus>(initialShop);
  const [saving, setSaving] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<UpdateShopInput>({
    resolver: zodResolver(updateShopSchema),
    defaultValues: {
      owner_name: shop.owner_name,
      owner_email: shop.owner_email ?? "",
      phone: shop.phone ?? "",
      address: shop.address,
      ward: shop.ward,
      issue_date: shop.issue_date,
      valid_until: shop.valid_until,
    },
  });

  async function onSubmit(values: UpdateShopInput) {
    setSaving(true);
    try {
      const supabase = createClient();
      // Only allowed mutable fields are sent; uid and shop_name are immutable in DB too.
      // owner_email can only be assigned/changed by super_admin.
      const updatePayload: Record<string, string | null> = {
        owner_name: values.owner_name,
        phone: values.phone || null,
        address: values.address,
        ward: values.ward,
        issue_date: values.issue_date,
        valid_until: values.valid_until,
      };
      if (staffRole === "super_admin") {
        updatePayload.owner_email = values.owner_email || null;
      }

      const { error } = await supabase.from("shops").update(updatePayload).eq("id", shop.id);

      if (error) {
        showToast(error.message || "Failed to update shop.", "error");
        setSaving(false);
        return;
      }

      const { data: refreshed } = await supabase
        .from("shops_with_status")
        .select("*")
        .eq("id", shop.id)
        .single();

      if (refreshed) {
        setShop(refreshed as ShopWithStatus);
      }

      showToast("Shop details updated.", "success");
      router.refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unexpected error.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(reason?: string) {
    if (!reason) return;
    setStatusLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("revoke_shop", {
        p_shop_id: shop.id,
        p_reason: reason,
      });

      if (error) {
        showToast(error.message || "Failed to revoke certificate.", "error");
        return;
      }

      const { data: refreshed } = await supabase
        .from("shops_with_status")
        .select("*")
        .eq("id", shop.id)
        .single();

      if (refreshed) setShop(refreshed as ShopWithStatus);
      showToast(`Certificate ${shop.uid} has been revoked.`, "warning");
      setRevokeOpen(false);
      router.refresh();
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleReinstate() {
    setStatusLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reinstate_shop", {
        p_shop_id: shop.id,
        p_reason: "Reinstated by Super Admin",
      });

      if (error) {
        showToast(error.message || "Failed to reinstate certificate.", "error");
        return;
      }

      const { data: refreshed } = await supabase
        .from("shops_with_status")
        .select("*")
        .eq("id", shop.id)
        .single();

      if (refreshed) setShop(refreshed as ShopWithStatus);
      showToast(`Certificate ${shop.uid} reinstated.`, "success");
      setReinstateOpen(false);
      router.refresh();
    } finally {
      setStatusLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="rounded-xl border border-[#171c1a]/10 bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-base font-medium tracking-wider text-[#171c1a] bg-[#f8fafc] border border-[#171c1a]/10 px-3 py-1 rounded-lg tabular-nums">
              {shop.uid}
            </span>
            <StatusBadge status={shop.computed_status} label={shop.computed_status} />
          </div>
          <h1 className="text-xl sm:text-2xl font-medium text-[#171c1a]">{shop.shop_name}</h1>
          <p className="text-xs text-[#69726d] tabular-nums">
            Created by {shop.created_by} on {formatDateIndian(shop.created_at)} ·{" "}
            <span className="font-medium text-[#171c1a]">{shop.scan_count}</span> verification{" "}
            {shop.scan_count === 1 ? "scan" : "scans"}
            {shop.last_scanned_at ? ` · Last scan ${formatDateIndian(shop.last_scanned_at)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DownloadLetterpadButton shop={shop} />

          <Link
            href={`/verify/${encodeURIComponent(shop.uid)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-4 text-sm font-medium text-[#171c1a] hover:bg-[#f1f5f9] transition-colors"
          >
            <ExternalLink className="h-4 w-4 text-[#4a524e]" strokeWidth={1.5} />
            <span>Public verify</span>
          </Link>

          {staffRole === "super_admin" && shop.status === "active" && (
            <button
              type="button"
              onClick={() => setRevokeOpen(true)}
              className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] px-4 text-sm font-medium text-[#991b1b] hover:bg-[#fee2e2] transition-colors cursor-pointer"
            >
              <ShieldBan className="h-4 w-4" strokeWidth={1.5} />
              <span>Revoke</span>
            </button>
          )}

          {staffRole === "super_admin" && shop.status === "revoked" && (
            <button
              type="button"
              onClick={() => setReinstateOpen(true)}
              className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-[#16a34a]/25 bg-[#16a34a]/10 px-4 text-sm font-medium text-[#146c38] hover:bg-[#16a34a]/20 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
              <span>Reinstate</span>
            </button>
          )}
        </div>
      </div>

      {shop.status === "revoked" && (
        <div
          role="alert"
          className="rounded-xl border border-[#dc2626]/25 bg-[#fef2f2] p-4 text-sm text-[#991b1b]"
        >
          <p className="font-medium">This certificate is revoked</p>
          <p className="mt-1">
            Reason: {shop.revoked_reason || "Not specified"}{" "}
            {shop.revoked_at ? `(${formatDateIndian(shop.revoked_at)})` : ""}
          </p>
        </div>
      )}

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl border border-[#171c1a]/10 bg-white p-6 sm:p-8 space-y-6"
        noValidate
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Reference ID (Immutable)
            </label>
            <input
              type="text"
              value={shop.uid}
              disabled
              readOnly
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-600 cursor-not-allowed min-h-[44px]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Shop Name (Immutable)
            </label>
            <input
              type="text"
              value={shop.shop_name}
              disabled
              readOnly
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-600 cursor-not-allowed min-h-[44px]"
            />
          </div>

          <div>
            <label
              htmlFor="owner_name"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Owner / Proprietor Name <span className="text-red-700">*</span>
            </label>
            <input
              id="owner_name"
              type="text"
              {...register("owner_name")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
            />
            {errors.owner_name && (
              <p className="mt-1 text-xs font-medium text-red-700">{errors.owner_name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              {...register("phone")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
            />
            {errors.phone && (
              <p className="mt-1 text-xs font-medium text-red-700">{errors.phone.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="owner_email"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Shop Owner Login Email{" "}
              <span className="text-xs font-normal text-slate-500">
                {staffRole === "super_admin"
                  ? "(optional — lets this shop log in with Google at /login)"
                  : "(assigned by Super Admin only)"}
              </span>
            </label>
            {staffRole === "super_admin" ? (
              <>
                <input
                  id="owner_email"
                  type="email"
                  {...register("owner_email")}
                  placeholder="e.g. shopowner@gmail.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
                />
                {errors.owner_email && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {errors.owner_email.message}
                  </p>
                )}
              </>
            ) : (
              <input
                id="owner_email"
                type="text"
                value={shop.owner_email || "Not assigned"}
                disabled
                readOnly
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600 cursor-not-allowed min-h-[44px]"
              />
            )}
          </div>

          <div>
            <label htmlFor="ward" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Ward / Panchayat <span className="text-red-700">*</span>
            </label>
            <input
              id="ward"
              type="text"
              {...register("ward")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
            />
            {errors.ward && (
              <p className="mt-1 text-xs font-medium text-red-700">{errors.ward.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="issue_date"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Issue Date <span className="text-red-700">*</span>
              </label>
              <input
                id="issue_date"
                type="date"
                {...register("issue_date")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
              />
              {errors.issue_date && (
                <p className="mt-1 text-xs font-medium text-red-700">{errors.issue_date.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="valid_until"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Valid Until <span className="text-red-700">*</span>
              </label>
              <input
                id="valid_until"
                type="date"
                {...register("valid_until")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
              />
              {errors.valid_until && (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {errors.valid_until.message}
                </p>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="address" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Shop Address <span className="text-red-700">*</span>
            </label>
            <textarea
              id="address"
              rows={3}
              {...register("address")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none"
            />
            {errors.address && (
              <p className="mt-1 text-xs font-medium text-red-700">{errors.address.message}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Shops
          </Link>

          <button
            type="submit"
            disabled={saving || !isDirty}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1a3b8b] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#112966] disabled:opacity-50 cursor-pointer min-h-[44px]"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={revokeOpen}
        title={`Revoke ${shop.uid}?`}
        description={`Revoking "${shop.shop_name}" will immediately show a red REVOKED status on public QR verification and block PDF letterpad downloads.`}
        confirmLabel="Confirm Revocation"
        variant="danger"
        requireReason
        reasonLabel="Revocation Reason (stored in audit log)"
        reasonPlaceholder="e.g. Non-compliance with waste segregation norms"
        loading={statusLoading}
        onCancel={() => setRevokeOpen(false)}
        onConfirm={handleRevoke}
      />

      <ConfirmDialog
        open={reinstateOpen}
        title={`Reinstate ${shop.uid}?`}
        description={`Reinstating "${shop.shop_name}" restores its certificate status (Active if valid-until date is in the future, otherwise Expired).`}
        confirmLabel="Confirm Reinstate"
        variant="primary"
        loading={statusLoading}
        onCancel={() => setReinstateOpen(false)}
        onConfirm={handleReinstate}
      />
    </div>
  );
}
