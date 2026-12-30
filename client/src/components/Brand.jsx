import { MessageCircle } from "lucide-react";

export function Brand({ light = false }) {
  return (
    <div className={`flex items-center gap-3 ${light ? "text-white" : "text-slate-950"}`}>
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-[14px] bg-[#3158db] text-white shadow-lg shadow-blue-950/15">
        <MessageCircle size={21} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col">
        <span className="text-[21px] font-bold leading-none tracking-[-0.055em]">
          VO<span className={light ? "text-blue-200" : "text-[#3158db]"}>X</span>O
        </span>
        <span className={`mt-1 text-[8px] font-semibold uppercase tracking-[0.14em] ${light ? "text-blue-100/65" : "text-slate-500"}`}>
          Real-time Messaging
        </span>
      </span>
    </div>
  );
}
