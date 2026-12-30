import { ArrowUpRight, MessageCircle, Search } from "lucide-react";

export function ConversationEmptyState({ userName, onFindPeople, connected }) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-6 py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.025]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.035]" />
      <div className="relative max-w-[410px] text-center">
        <span className="relative mx-auto grid size-[78px] place-items-center rounded-[26px] border border-[#7895fa]/20 bg-[linear-gradient(145deg,rgba(74,108,214,0.2),rgba(22,33,57,0.72))] text-[#a6baff] shadow-[0_18px_70px_rgba(30,60,145,0.16)]">
          <MessageCircle size={30} strokeWidth={1.6} />
          <span className="absolute -right-1 -top-1 size-3 rounded-full bg-[#7090ff] shadow-[0_0_16px_rgba(112,144,255,0.65)]" />
        </span>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.23em] text-[#8299d5]">Connect. Converse. Instantly.</p>
        <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.045em] text-slate-100 sm:text-[30px]">
          {userName ? `Good to see you, ${userName}.` : "Your conversations start here."}
        </h2>
        <p className="mx-auto mt-3 max-w-[360px] text-[13px] leading-6 text-slate-500">
          Search the people directory to find someone. Conversations you start will appear here.
        </p>
        <button
          type="button"
          onClick={onFindPeople}
          className="mx-auto mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#5c79db]/30 bg-[#3158db]/10 px-4 text-[13px] font-semibold text-[#a9bbff] transition hover:border-[#7692f1]/55 hover:bg-[#3158db]/20"
        >
          <Search size={15} /> Find people <ArrowUpRight size={14} className="ml-1" />
        </button>
        <p className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-600">
          <span className={`size-1.5 rounded-full ${connected ? "bg-emerald-400/80" : "bg-amber-300/80"}`} />
          {connected ? "Live updates connected" : "Connecting to live updates"}
        </p>
      </div>
    </div>
  );
}
