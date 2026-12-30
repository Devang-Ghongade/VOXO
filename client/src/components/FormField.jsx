import { useId } from "react";

export function FormField({ label, error, className = "", ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={`space-y-2 ${className}`}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`h-12 w-full rounded-xl border bg-white px-4 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#5276e9] focus:ring-4 focus:ring-blue-100 ${error ? "border-red-300" : "border-slate-200"}`}
        {...inputProps}
      />
      {error && <p id={errorId} className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
