import { useEffect, useRef } from "react";
import { ArrowUp, LoaderCircle, MessageCircle } from "lucide-react";
import { MessageBubble } from "./MessageBubble.jsx";

export function MessageList({
  messages = [],
  currentUserId,
  loading,
  error,
  onRetry,
  hasMore,
  loadingOlder,
  onLoadOlder,
  typing
}) {
  const scrollRef = useRef(null);
  const shouldStickToBottom = useRef(true);
  const pendingScrollAnchor = useRef(null);
  const firstMessageId = messages[0]?.id;

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const anchor = pendingScrollAnchor.current;
    if (anchor) {
      if (firstMessageId && firstMessageId !== anchor.firstMessageId) {
        container.scrollTop = anchor.scrollTop + container.scrollHeight - anchor.scrollHeight;
        pendingScrollAnchor.current = null;
      } else if (!loadingOlder) {
        pendingScrollAnchor.current = null;
      }
    } else if (shouldStickToBottom.current) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  }, [firstMessageId, loadingOlder, messages.length, typing]);

  function loadOlderMessages() {
    const container = scrollRef.current;
    if (container) {
      pendingScrollAnchor.current = {
        firstMessageId,
        scrollHeight: container.scrollHeight,
        scrollTop: container.scrollTop
      };
    }
    onLoadOlder();
  }

  if (loading && messages.length === 0) {
    return (
      <div role="status" className="flex min-h-0 flex-1 items-center justify-center gap-2 text-xs text-slate-500">
        <LoaderCircle size={16} className="animate-spin text-[#7895fa]" /> Loading message history
      </div>
    );
  }

  if (error && messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-sm font-semibold text-rose-200">Couldn’t load this conversation</p>
        <p className="mt-2 max-w-sm text-xs leading-5 text-rose-200/60">{error}</p>
        <button type="button" onClick={onRetry} className="mt-4 text-xs font-semibold text-rose-200 underline underline-offset-4">Try again</button>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
        <span className="grid size-12 place-items-center rounded-2xl border border-white/[0.06] bg-white/[0.025] text-slate-500">
          <MessageCircle size={20} />
        </span>
        <h3 className="mt-4 text-sm font-semibold text-slate-300">No messages here yet</h3>
        <p className="mt-1.5 max-w-[280px] text-xs leading-5 text-slate-600">
          Send a message to start this conversation.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-label="Messages"
      aria-relevant="additions text"
      onScroll={(event) => {
        const container = event.currentTarget;
        shouldStickToBottom.current = container.scrollHeight - container.clientHeight - container.scrollTop < 80;
      }}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-5 sm:px-8 sm:py-7"
    >
      {error && <p role="alert" className="mx-auto rounded-lg bg-rose-400/[0.08] px-3 py-2 text-xs text-rose-200">{error}</p>}
      {hasMore && (
        <button type="button" disabled={loadingOlder} onClick={loadOlderMessages} className="mx-auto inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-medium text-slate-500 hover:bg-white/[0.04] hover:text-slate-300 disabled:opacity-50">
          {loadingOlder ? <LoaderCircle size={13} className="animate-spin" /> : <ArrowUp size={14} />}
          Load older messages
        </button>
      )}
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} isOwnMessage={message.senderId === currentUserId} />
      ))}
      {typing && (
        <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-md border border-white/[0.07] bg-[#151e30] px-4 py-3" aria-label="The other person is typing">
          <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
          <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
          <span className="size-1.5 animate-bounce rounded-full bg-slate-400" />
        </div>
      )}
    </div>
  );
}
