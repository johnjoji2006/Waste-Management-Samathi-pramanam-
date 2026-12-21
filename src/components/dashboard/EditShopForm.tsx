"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Lock, ExternalLink, ShieldBan, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SHOP_DETAIL_COLUMNS } from "@/lib/supabase/queries";
import { invalidateCache } from "@/lib/cache/client-cache";
import { formatDateIndian } from "@/lib/domain/status";
import type { ShopDetailItem, StaffRole } from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { ConfirmDialog } from "./ConfirmDialog";
import { DownloadLetterpadButton } from "@/components/pdf/DownloadLetterpadButton";
import { useToast } from "@/components/ui/ToastProvider";

interface EditShopFormProps {
  shop: ShopDetailItem;
  staffRole: StaffRole;
}

export function EditShopForm({ shop: initialShop, staffRole }: EditShopFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [shop, setShop] = useState<ShopDetailItem>(initialShop);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);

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
        .select(SHOP_DETAIL_COLUMNS)
        .eq("id", shop.id)
        .single();

      if (refreshed) setShop(refreshed as ShopDetailItem);
      invalidateCache("shops:");
      invalidateCache("admin:");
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
        .select(SHOP_DETAIL_COLUMNS)
        .eq("id", shop.id)
        .single();

      if (refreshed) setShop(refreshed as ShopDetailItem);
      invalidateCache("shops:");
      invalidateCache("admin:");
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

      {/* Read-only Certificate Details */}
      <div className="rounded-xl border border-[#171c1a]/10 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-slate-900">Issued Certificate Details</h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            Locked after issuance
          </span>
        </div>

        <dl className="grid gap-5 sm:grid-cols-2 text-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Reference ID</dt>
            <dd className="mt-1 font-mono font-semibold text-slate-900">{shop.uid}</dd>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Shop Name</dt>
            <dd className="mt-1 font-semibold text-slate-900 [overflow-wrap:anywhere]">
              {shop.shop_name}
            </dd>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Owner / Proprietor Name</dt>
            <dd className="mt-1 text-slate-900 [overflow-wrap:anywhere]">{shop.owner_name}</dd>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Phone Number</dt>
            <dd className="mt-1 font-mono text-slate-900 [overflow-wrap:anywhere]">
              {shop.phone || "—"}
            </dd>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Ward / Building No</dt>
            <dd className="mt-1 text-slate-900 [overflow-wrap:anywhere]">{shop.ward}</dd>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">District</dt>
            <dd className="mt-1 text-slate-900 [overflow-wrap:anywhere]">
              {shop.district || "—"}
            </dd>
          </div>

          <div className="sm:col-span-2 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-semibold text-slate-500">Issue Date</dt>
              <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                {formatDateIndian(shop.issue_date)}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-semibold text-slate-500">Valid Until</dt>
              <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {formatDateIndian(shop.valid_until)}
              </dd>
            </div>
          </div>

          <div className="sm:col-span-2 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-500">Shop Address</dt>
            <dd className="mt-1 text-slate-900 whitespace-pre-line [overflow-wrap:anywhere]">
              {shop.address}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Shops
          </Link>
        </div>
      </div>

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
