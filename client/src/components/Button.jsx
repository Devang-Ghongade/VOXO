import { LoaderCircle } from "lucide-react";

export function Button({ children, loading = false, disabled = false, className = "", ...props }) {
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#244fd3] px-5 font-semibold text-white shadow-[0_8px_18px_rgba(36,79,211,0.2)] transition hover:bg-[#1e43bb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244fd3] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      disabled={loading || disabled}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />}
      {children}
    </button>
  );
}
