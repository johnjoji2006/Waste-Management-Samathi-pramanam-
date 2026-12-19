export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-14 rounded-xl bg-white border border-[#e1e4ed]" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-slate-200/80" />
          <div className="h-4 w-72 rounded bg-slate-200/60" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-36 rounded-lg bg-slate-200/80" />
          <div className="h-10 w-36 rounded-lg bg-slate-200/80" />
        </div>
      </div>
      <div className="h-24 rounded-xl bg-white border border-[#171c1a]/10" />
      <div className="rounded-xl bg-white border border-[#171c1a]/10 p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-12 rounded-lg bg-[#f8fafc]" />
        ))}
      </div>
    </div>
  );
}
