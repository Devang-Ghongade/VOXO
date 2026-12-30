import { ChevronLeft, Info, LoaderCircle, LogOut } from "lucide-react";
import { Avatar } from "./Avatar.jsx";
import { ConversationEmptyState } from "./ConversationEmptyState.jsx";
import { MessageComposer } from "./MessageComposer.jsx";
import { MessageList } from "./MessageList.jsx";

function formatLastSeen(lastSeen) {
  if (!lastSeen) return "Last seen recently";
  const date = new Date(lastSeen);
  if (Number.isNaN(date.getTime())) return "Last seen recently";
  return `Last seen ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date)}`;
}

export function ChatWorkspace({
  user,
  contact,
  messages,
  messagesLoading,
  messagesError,
  onRetryMessages,
  hasMoreMessages,
  loadingOlderMessages,
  onLoadOlderMessages,
  sending,
  sendError,
  onSendMessage,
  onTyping,
  typing,
  connected,
  detailsOpen,
  onFindPeople,
  onBack,
  onToggleDetails,
  showMobileLogout,
  onLogout,
  logoutBusy,
  logoutError
}) {
  if (!contact) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center border-b border-white/[0.07] px-5 sm:px-8">
          <div>
            <p className="text-sm font-semibold text-slate-200">Your space</p>
            <p className="mt-1 text-[11px] text-slate-600">A considered place for conversation</p>
          </div>
          <div className="ml-auto flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1.5 text-[10px] text-slate-500">
            <span className="size-1.5 rounded-full bg-emerald-400" /> Secure session
          </div>
        </header>
        <ConversationEmptyState
          userName={user.name.split(" ")[0]}
          onFindPeople={onFindPeople}
          connected={connected}
        />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-white/[0.07] px-4 sm:px-7">
        <button type="button" onClick={onBack} aria-label="Back to conversations" className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-white/[0.05] md:hidden">
          <ChevronLeft size={20} />
        </button>
        <Avatar name={contact.name} avatar={contact.avatar} sizeClassName="size-10" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[13px] font-semibold text-slate-100">{contact.name}</h2>
          <p className={`mt-1 flex items-center gap-1.5 text-[10px] ${typing ? "text-[#9db3ff]" : contact.online ? "text-emerald-300" : "text-slate-500"}`}>
            <span className={`size-1.5 rounded-full ${typing ? "bg-[#8da8ff]" : contact.online ? "bg-emerald-400" : "bg-slate-600"}`} />
            {typing ? "Typing…" : contact.online ? "Online now" : formatLastSeen(contact.lastSeen)}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {showMobileLogout && (
            <button
              type="button"
              onClick={onLogout}
              disabled={logoutBusy}
              aria-busy={logoutBusy}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-rose-300/25 bg-rose-400/[0.08] px-2.5 text-[11px] font-semibold text-rose-100 transition hover:border-rose-200/40 hover:bg-rose-400/[0.15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200 disabled:cursor-wait disabled:opacity-60"
            >
              {logoutBusy
                ? <LoaderCircle aria-hidden="true" size={15} className="animate-spin" />
                : <LogOut aria-hidden="true" size={15} />}
              <span>{logoutBusy ? "Signing out…" : "Sign Out"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleDetails}
            aria-label="View contact profile"
            aria-expanded={detailsOpen}
            aria-controls="contact-profile-panel"
            title="Contact profile"
            className="grid size-9 place-items-center rounded-xl text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-200"
          >
            <Info size={17} />
          </button>
        </div>
      </header>
      {showMobileLogout && logoutError && (
        <p role="alert" className="border-b border-rose-300/15 bg-rose-400/[0.06] px-4 py-2 text-center text-xs text-rose-200">
          {logoutError}
        </p>
      )}
      {!connected && (
        <div role="status" className="border-b border-amber-300/10 bg-amber-300/[0.035] px-5 py-2 text-center text-[11px] text-amber-200/70">
          Reconnecting to live updates. Messages can still be sent securely.
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col">
        <MessageList
          key={contact.id}
          messages={messages}
          currentUserId={user.id}
          loading={messagesLoading}
          error={messagesError}
          onRetry={onRetryMessages}
          hasMore={hasMoreMessages}
          loadingOlder={loadingOlderMessages}
          onLoadOlder={onLoadOlderMessages}
          typing={typing}
        />
        <MessageComposer
          key={contact.id}
          onSend={onSendMessage}
          onTyping={onTyping}
          sending={sending}
          error={sendError}
        />
      </div>
    </section>
  );
}
