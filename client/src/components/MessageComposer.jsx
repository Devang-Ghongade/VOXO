import { useState } from "react";
import { Send } from "lucide-react";

export function MessageComposer({ onSend, onTyping, sending, error }) {
  const [text, setText] = useState("");

  async function submit(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;

    if (await onSend(message)) {
      setText("");
      onTyping("");
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function updateText(event) {
    const value = event.target.value;
    setText(value);
    onTyping(value);
  }

  return (
    <form className="border-t border-white/[0.07] bg-[#0d1421] px-4 py-4 sm:px-7 sm:py-5" onSubmit={submit}>
      <div className={`flex items-end gap-2 rounded-2xl border bg-[#111a2a] p-2 sm:gap-3 sm:p-2.5 ${error ? "border-rose-400/40" : "border-white/[0.09]"}`}>
        <textarea
          value={text}
          onChange={updateText}
          onKeyDown={handleKeyDown}
          maxLength={4000}
          disabled={sending}
          aria-label="Message"
          aria-describedby={error ? "message-send-error" : "message-composer-hint"}
          rows={1}
          placeholder="Write a message…"
          className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-1 py-2 text-[13px] leading-5 text-slate-200 outline-none placeholder:text-slate-600 disabled:cursor-wait disabled:opacity-70"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          aria-label="Send message"
          title="Send message"
          className="mb-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-[#3158db] text-white transition hover:bg-[#426be9] disabled:bg-[#3158db]/30 disabled:text-blue-200/50"
        >
          {sending ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Send size={16} />}
        </button>
      </div>
      {error ? (
        <p id="message-send-error" role="alert" className="mt-2 text-center text-[11px] text-rose-300">{error}</p>
      ) : (
        <p id="message-composer-hint" className="mt-2.5 text-center text-[10px] text-slate-600">
          Enter to send <span className="px-1 text-slate-700">·</span> Shift+Enter for a new line
        </p>
      )}
    </form>
  );
}
