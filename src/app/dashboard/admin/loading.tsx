export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-slate-200/80" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-24 rounded-xl bg-white border border-[#171c1a]/10" />
        ))}
      </div>
      <div className="h-11 rounded-xl bg-white border border-[#171c1a]/10" />
      <div className="h-72 rounded-xl bg-white border border-[#171c1a]/10" />
    </div>
  );
}
