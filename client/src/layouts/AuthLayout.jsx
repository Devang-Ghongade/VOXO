import { ArrowUpRight, LockKeyhole, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Brand } from "../components/Brand.jsx";

export function AuthLayout({ children, title, description, footer }) {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(460px,0.9fr)_1.1fr]">
      <section className="flex min-h-screen flex-col px-6 py-7 sm:px-12 lg:px-[clamp(48px,8vw,132px)]">
        <header><Brand /></header>
        <div className="mx-auto my-auto w-full max-w-[410px] py-12">
          <div className="mb-9">
            <p className="mb-3 text-xs font-bold tracking-[0.04em] text-[#3158db]">Connect. Converse. Instantly.</p>
            <h1 className="text-[34px] font-semibold tracking-[-0.045em] text-slate-950">{title}</h1>
            <p className="mt-2 text-[15px] leading-6 text-slate-500">{description}</p>
          </div>
          {children}
          <p className="mt-7 text-center text-sm text-slate-500">{footer}</p>
        </div>
        <div className="flex items-center justify-between gap-4 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} VOXO</span>
          <span className="flex items-center gap-1.5"><LockKeyhole size={13} /> Private by design</span>
        </div>
      </section>
      <aside className="relative hidden min-h-screen overflow-hidden bg-[#101c43] px-12 py-11 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_68%_36%,rgba(62,107,247,0.55),transparent_44%),radial-gradient(ellipse_at_15%_95%,rgba(58,85,191,0.3),transparent_40%)]" />
        <div className="absolute -right-32 top-28 size-[480px] rounded-full border border-white/[0.08]" />
        <div className="absolute -right-10 top-48 size-[310px] rounded-full border border-white/[0.1]" />
        <div className="relative"><Brand light /></div>
        <div className="relative max-w-[530px] pb-10">
          <span className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-blue-100">
            <Sparkles size={14} /> Connect. Converse. Instantly.
          </span>
          <h2 className="text-[clamp(40px,5vw,68px)] font-medium leading-[1.07] tracking-[-0.055em]">
            Good conversations <span className="text-blue-300">move us forward.</span>
          </h2>
          <p className="mt-6 max-w-[420px] text-base leading-7 text-blue-100/70">
            A calm, considered space for the people and ideas that matter.
          </p>
          <div className="mt-10 flex items-center gap-3 text-sm text-blue-100/80">
            <span className="flex -space-x-2">
              <span className="grid size-8 place-items-center rounded-full border-2 border-[#17234b] bg-[#b4c6ff] text-[10px] font-bold text-[#233b8c]">S</span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-[#17234b] bg-[#f6cbaa] text-[10px] font-bold text-[#704323]">I</span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-[#17234b] bg-[#c4eadc] text-[10px] font-bold text-[#28634d]">Q</span>
            </span>
            <span>Made for meaningful connection</span>
            <ArrowUpRight size={15} className="text-blue-300" />
          </div>
        </div>
        <div className="relative text-xs text-blue-100/45">Thoughtfully connected. Securely yours.</div>
      </aside>
    </main>
  );
}
