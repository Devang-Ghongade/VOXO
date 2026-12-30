import { LoaderCircle } from "lucide-react";

export function LoadingScreen({ error, onRetry }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#090f1b] px-6 text-slate-200" aria-busy={!error}>
      {error ? (
        <section role="alert" className="max-w-sm text-center">
          <h1 className="text-base font-semibold text-slate-100">Couldn’t verify your session</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 min-h-11 rounded-xl border border-[#5c79db]/40 px-4 text-sm font-semibold text-[#a9bbff] hover:bg-[#3158db]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7895fa]"
          >
            Try again
          </button>
        </section>
      ) : (
        <div role="status" aria-label="Loading your account">
          <LoaderCircle className="animate-spin text-[#7895fa]" size={30} />
        </div>
      )}
    </main>
  );
}
