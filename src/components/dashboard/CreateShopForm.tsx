"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, ArrowLeft, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { invalidateCache } from "@/lib/cache/client-cache";
import { createShopSchema, type CreateShopInput } from "@/lib/domain/validation";
import { addDaysIsoDate, getTodayInIst } from "@/lib/domain/status";
import { SAMITHI_CONFIG } from "@/config/samithi";
import { DistrictSelect } from "@/components/ui/DistrictSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface CreateShopFormProps {
  defaultDistrict?: string;
}

export function CreateShopForm({
  defaultDistrict = SAMITHI_CONFIG.defaultDistrict,
}: CreateShopFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const todayIst = getTodayInIst();
  const defaultValidUntil = addDaysIsoDate(todayIst, SAMITHI_CONFIG.defaultValidityDays);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateShopInput>({
    resolver: zodResolver(createShopSchema),
    defaultValues: {
      shop_name: "",
      owner_name: "",
      phone: "",
      address: "",
      ward: "",
      district: defaultDistrict,
      issue_date: todayIst,
      valid_until: defaultValidUntil,
    },
  });

  async function onSubmit(values: CreateShopInput) {
    setSubmitting(true);
    try {
      const supabase = createClient();
      // Pass a placeholder uid matching format only if TS/DB expects non-null,
      // DB BEFORE INSERT trigger always overrides `uid` with generate_shop_uid().
      const { data, error } = await supabase
        .from("shops")
        .insert({
          uid: "HWMS-22222222",
          shop_name: values.shop_name,
          owner_name: values.owner_name,
          phone: values.phone || null,
          address: values.address,
          ward: values.ward,
          district: values.district,
          issue_date: values.issue_date,
          valid_until: values.valid_until,
          created_by: "pending",
        })
        .select("id, uid")
        .single();

      if (error) {
        if (error.message.includes("district") || error.code === "PGRST204") {
          showToast(
            "Run supabase/migrations/202612190008_shops_district.sql in Supabase SQL Editor first.",
            "error"
          );
        } else {
          showToast(error.message || "Failed to register shop.", "error");
        }
        setSubmitting(false);
        return;
      }

      invalidateCache("shops:");
      invalidateCache("admin:");
      showToast(`Registered shop with Reference ID ${data.uid}`, "success");
      router.push(`/dashboard/shops/${data.id}`);
      router.refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unexpected error occurred.", "error");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-xl border border-[#171c1a]/10 bg-white p-6 sm:p-8 space-y-6"
      noValidate
    >
      <div className="rounded-lg bg-[#f8fafc] border border-[#171c1a]/10 p-4 flex items-start gap-3 text-sm text-[#171c1a]">
        <Info className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div>
          <p className="font-medium">Automatic Reference ID and immutability</p>
          <p className="text-[#4a524e] mt-0.5">
            A unique, non-guessable <span className="font-mono font-medium">HWMS-XXXXXXXX</span>{" "}
            Reference ID is generated in the database. Both the Reference ID and{" "}
            <span className="font-medium text-[#171c1a]">Shop Name</span> cannot be altered after
            creation.
          </p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="shop_name" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Shop / Establishment Name <span className="text-red-700">*</span>
          </label>
          <input
            id="shop_name"
            type="text"
            {...register("shop_name")}
            placeholder="e.g. Malabar Spice Traders"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
          />
          {errors.shop_name && (
            <p className="mt-1 text-xs font-medium text-red-700">{errors.shop_name.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="owner_name" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Owner / Proprietor Name <span className="text-red-700">*</span>
          </label>
          <input
            id="owner_name"
            type="text"
            {...register("owner_name")}
            placeholder="e.g. Rajesh Nair"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
          />
          {errors.owner_name && (
            <p className="mt-1 text-xs font-medium text-red-700">{errors.owner_name.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Phone Number <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="phone"
            type="tel"
            {...register("phone")}
            placeholder="e.g. +91 98470 00000"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
          />
          {errors.phone && (
            <p className="mt-1 text-xs font-medium text-red-700">{errors.phone.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="ward" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Ward / Building No <span className="text-red-700">*</span>
          </label>
          <input
            id="ward"
            type="text"
            {...register("ward")}
            placeholder="e.g. Ward 14 / Building No. 12"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none min-h-[44px]"
          />
          {errors.ward && (
            <p className="mt-1 text-xs font-medium text-red-700">{errors.ward.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="district" className="block text-sm font-semibold text-slate-800 mb-1.5">
            District (Kerala) <span className="text-red-700">*</span>
          </label>
          <Controller
            name="district"
            control={control}
            render={({ field }) => (
              <DistrictSelect
                id="district"
                value={field.value}
                onChange={field.onChange}
                buttonClassName="w-full min-h-[44px] inline-flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 hover:border-[#1a3b8b]/60 focus:border-[#1a3b8b] focus:outline-none cursor-pointer"
              />
            )}
          />
          {errors.district && (
            <p className="mt-1 text-xs font-medium text-red-700">{errors.district.message}</p>
          )}
        </div>

        <div className="sm:col-span-2 grid grid-cols-2 gap-3">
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
              <p className="mt-1 text-xs font-medium text-red-700">{errors.valid_until.message}</p>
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
            placeholder="Building No., Street, Landmark, PIN"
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
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1a3b8b] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#112966] disabled:opacity-60 cursor-pointer min-h-[44px]"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{submitting ? "Generating ID & Saving..." : "Register Shop"}</span>
        </button>
      </div>
    </form>
  );
}
