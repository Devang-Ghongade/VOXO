import { MessageSquareText, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "./Avatar.jsx";

export function SidebarRail({ user, onFindPeople, onShowMessages }) {
  return (
    <aside className="hidden h-full w-[76px] shrink-0 flex-col items-center border-r border-white/[0.06] bg-[#080e19] py-5 md:flex">
      <Link to="/" aria-label="VOXO home" title="VOXO" className="grid size-11 place-items-center rounded-[15px] bg-[#3158db] text-white shadow-[0_8px_28px_rgba(49,88,219,0.28)]">
        <MessageSquareText size={21} strokeWidth={2.2} />
      </Link>
      <nav aria-label="Main navigation" className="mt-12 flex flex-col gap-3">
        <button
          type="button"
          aria-label="Messages"
          title="Messages"
          onClick={onShowMessages}
          className="grid size-11 place-items-center rounded-[14px] bg-[#23365f] text-[#89a6ff] ring-1 ring-inset ring-[#5275de]/20 transition hover:bg-[#2b416d]"
        >
          <MessageSquareText size={19} />
        </button>
        <button
          type="button"
          aria-label="Find people"
          title="Find people"
          onClick={onFindPeople}
          className="grid size-11 place-items-center rounded-[14px] text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
        >
          <Users size={19} />
        </button>
      </nav>
      <div className="mt-auto flex flex-col items-center gap-4">
        <span className="grid size-8 place-items-center rounded-xl bg-white/[0.04] text-[9px] font-bold tracking-tight text-slate-500">VOXO</span>
        <Avatar name={user.name} avatar={user.avatar} sizeClassName="size-10" />
      </div>
    </aside>
  );
}
