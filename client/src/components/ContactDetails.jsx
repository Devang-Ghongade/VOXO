import { useEffect, useRef, useState } from "react";
import { AtSign, CircleUserRound, Clock3, X } from "lucide-react";
import { Avatar } from "./Avatar.jsx";

function formatLastSeen(lastSeen) {
  if (!lastSeen) return "Last seen recently";
  const date = new Date(lastSeen);
  if (Number.isNaN(date.getTime())) return "Last seen recently";
  return `Last seen ${new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date)}`;
}

export function ContactDetails({ contact, onClose }) {
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia("(max-width: 767px)").matches
  );
  onCloseRef.current = onClose;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const updateViewport = (event) => setIsMobile(event.matches);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", updateViewport);
    } else {
      mediaQuery.addListener(updateViewport);
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", updateViewport);
      } else {
        mediaQuery.removeListener(updateViewport);
      }
    };
  }, []);

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      } else if (isMobile && event.key === "Tab") {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [isMobile]);

  return (
    <aside
      id="contact-profile-panel"
      role={isMobile ? "dialog" : undefined}
      aria-modal={isMobile ? true : undefined}
      aria-labelledby="contact-profile-heading"
      className="fixed inset-0 z-30 flex flex-col bg-[#0d1524] md:relative md:inset-auto md:z-10 md:w-[290px] md:shrink-0 md:border-l md:border-white/[0.07]"
    >
      <header className="flex h-[72px] items-center justify-between border-b border-white/[0.07] px-5">
        <h2 id="contact-profile-heading" className="text-sm font-semibold text-slate-200">Contact profile</h2>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close contact profile"
          className="grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/[0.05] hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-[#6c8cff]"
        >
          <X size={17} />
        </button>
      </header>
      <div className="px-6 py-8 text-center">
        <div className="relative mx-auto w-fit">
          <Avatar name={contact.name} avatar={contact.avatar} sizeClassName="size-[76px]" className="text-lg" />
          <span className={`absolute bottom-1 right-0 size-3.5 rounded-full border-[3px] border-[#0d1524] ${contact.online ? "bg-emerald-400" : "bg-slate-600"}`} />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-100">{contact.name}</h3>
        <p className={`mt-2 inline-flex items-center gap-1.5 text-xs ${contact.online ? "text-emerald-300" : "text-slate-500"}`}>
          <span className={`size-1.5 rounded-full ${contact.online ? "bg-emerald-400" : "bg-slate-600"}`} />
          {contact.online ? "Online now" : formatLastSeen(contact.lastSeen)}
        </p>
      </div>
      <div className="px-5">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">Account details</p>
        <div className="space-y-1 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-start gap-3 rounded-xl px-2 py-2.5">
            <AtSign size={15} className="mt-0.5 shrink-0 text-slate-500" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-600">Email address</p>
              <p className="mt-1 break-all text-xs text-slate-300">{contact.email}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl px-2 py-2.5">
            {contact.online ? <CircleUserRound size={15} className="mt-0.5 shrink-0 text-emerald-400" /> : <Clock3 size={15} className="mt-0.5 shrink-0 text-slate-500" />}
            <div>
              <p className="text-[10px] text-slate-600">Availability</p>
              <p className="mt-1 text-xs text-slate-300">{contact.online ? "Online" : formatLastSeen(contact.lastSeen)}</p>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-auto px-6 py-5 text-center text-[10px] leading-5 text-slate-600">
        Profile details are provided by the VOXO people directory.
      </p>
    </aside>
  );
}
