import Image from "next/image";

/**
 * Framed About section illustration card.
 */
export function LetterpadSpecimen() {
  return (
    <div className="w-full rounded-tl-[20px] rounded-br-[20px] rounded-tr-[6px] rounded-bl-[6px] border-4 border-[#eaf7df] bg-[#f8fafc] p-3 sm:p-4 shadow-sm">
      <div className="rounded-xl border border-[#e1e4ed] bg-white overflow-hidden p-2">
        <Image
          src="/about-hwms.webp"
          alt="Hygiene Waste Management Samathi clean environment and waste collection illustration"
          width={1200}
          height={800}
          sizes="(max-width: 768px) 100vw, 420px"
          className="w-full h-auto block rounded-lg object-cover"
        />
      </div>
    </div>
  );
}
