import { ArrowRight, CheckCheck, CircleCheck, LoaderCircle, LogOut, MessageSquareText, Plus, Search, UserRound, X } from "lucide-react";
import { Avatar } from "./Avatar.jsx";

function formatConversationTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const isToday = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(undefined, isToday
    ? { hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric" }
  ).format(date);
}

function SearchResult({ user, starting, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(user)}
      disabled={starting}
      className="group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-white/[0.055] focus-visible:outline-2 focus-visible:outline-[#6c8cff] disabled:opacity-70"
    >
      <span className="relative">
        <Avatar name={user.name} avatar={user.avatar} sizeClassName="size-10" />
        <span className={`absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-[#0e1524] ${user.online ? "bg-emerald-400" : "bg-slate-600"}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-slate-200">{user.name}</span>
        <span className="mt-1 block truncate text-xs text-slate-500">{user.email}</span>
      </span>
      {starting
        ? <LoaderCircle size={15} className="animate-spin text-blue-300" />
        : <ArrowRight size={15} className="text-slate-600 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />}
    </button>
  );
}

function ConversationItem({ conversation, currentUserId, active, onSelect }) {
  const { participant, lastMessage, unreadCount } = conversation;
  const preview = lastMessage
    ? `${lastMessage.senderId === currentUserId ? "You: " : ""}${lastMessage.text}`
    : "Start your conversation";

  return (
    <button
      type="button"
      onClick={() => onSelect(conversation)}
      aria-current={active ? "true" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-[#6c8cff] ${active ? "bg-[#23365f]/70 ring-1 ring-inset ring-[#6e8df0]/15" : "hover:bg-white/[0.045]"}`}
    >
      <span className="relative">
        <Avatar name={participant.name} avatar={participant.avatar} sizeClassName="size-11" />
        <span className={`absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-[#0e1524] ${participant.online ? "bg-emerald-400" : "bg-slate-600"}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={`truncate text-[13px] font-semibold ${active ? "text-white" : "text-slate-200"}`}>{participant.name}</span>
          <span className="shrink-0 text-[10px] text-slate-600">{formatConversationTime(lastMessage?.createdAt ?? conversation.updatedAt)}</span>
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5">
          {lastMessage?.senderId === currentUserId && (
            <span className={`shrink-0 ${lastMessage.status === "read" ? "text-[#7e9aff]" : "text-slate-600"}`} aria-label={`Message ${lastMessage.status}`}>
              {lastMessage.status === "sent" ? <CircleCheck size={12} /> : <CheckCheck size={13} />}
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate text-xs ${unreadCount ? "font-medium text-slate-300" : "text-slate-500"}`}>{preview}</span>
          {unreadCount > 0 && (
            <span className="grid min-h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#4168e3] px-1.5 text-[10px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

export function ConversationSidebar({
  user,
  search,
  inputRef,
  conversations,
  conversationsLoading,
  conversationsError,
  retryConversations,
  activeConversationId,
  onSelectConversation,
  onSelectUser,
  startingRecipientId,
  startError,
  onLogout,
  logoutBusy,
  logoutError,
  showLogout = true
}) {
  const searchTerm = search.query.trim().toLowerCase();
  const hasSearch = searchTerm.length >= 2;
  const isSearching = searchTerm.length > 0;
  const matchingConversations = conversations.filter((conversation) =>
    conversation.participant.name.toLowerCase().includes(searchTerm)
    || conversation.participant.email.toLowerCase().includes(searchTerm)
    || conversation.lastMessage?.text.toLowerCase().includes(searchTerm)
  );

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-white/[0.07] bg-[#0e1524] md:w-[320px] xl:w-[360px]">
      <header className="px-5 pb-5 pt-5 sm:px-6 sm:pt-7">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8299d5]">VOXO · REAL-TIME MESSAGING</p>
            <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.04em] text-white">Messages</h1>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            aria-label="Find a person"
            title="Find a person"
            className="grid size-9 place-items-center rounded-xl border border-white/[0.09] bg-white/[0.035] text-slate-400 transition hover:border-[#526fc1]/50 hover:text-blue-200"
          >
            <Plus size={18} />
          </button>
        </div>
        <label className="mt-6 flex h-11 items-center gap-2.5 rounded-xl border border-white/[0.075] bg-[#090f1b]/80 px-3.5 text-slate-500 transition focus-within:border-[#5275de]/60 focus-within:ring-4 focus-within:ring-[#3158db]/10">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={search.query}
            onChange={(event) => search.setQuery(event.target.value)}
            placeholder="Search people"
            aria-label="Search people by name or email"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-200 outline-none placeholder:text-slate-600"
          />
          {search.query && (
            <button type="button" aria-label="Clear search" onClick={() => search.setQuery("")} className="text-slate-500 hover:text-slate-200">
              <X size={15} />
            </button>
          )}
        </label>
        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{isSearching ? "Search results" : "Your conversations"}</h2>
          <span className="rounded-full border border-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-slate-600">
            {isSearching ? "FILTERED" : `${conversations.length} THREADS`}
          </span>
        </div>
      </header>

      <section className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 sm:px-4" aria-live="polite">
        {isSearching ? (
          <div className="space-y-1">
            {matchingConversations.length > 0 && (
              <>
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">Conversations</p>
                {matchingConversations.map((conversation) => (
                  <ConversationItem
                    key={conversation.id}
                    conversation={conversation}
                    currentUserId={user.id}
                    active={conversation.id === activeConversationId}
                    onSelect={onSelectConversation}
                  />
                ))}
              </>
            )}
            {hasSearch && (
              <p className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">People</p>
            )}
            {hasSearch && search.loading && (
              <div role="status" className="flex items-center justify-center gap-2 py-7 text-xs text-slate-500">
                <LoaderCircle size={15} className="animate-spin text-[#7895fa]" /> Searching the directory
              </div>
            )}
            {hasSearch && !search.loading && search.error && (
              <div className="mx-1 mt-2 rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-4">
                <p className="text-sm font-medium text-rose-200">Couldn’t load people</p>
                <p className="mt-1 text-xs leading-5 text-rose-200/60">{search.error}</p>
                <button type="button" onClick={search.retry} className="mt-3 text-xs font-semibold text-rose-200 underline decoration-rose-200/30 underline-offset-4">
                  Try again
                </button>
              </div>
            )}
            {hasSearch && !search.loading && !search.error && search.users.length === 0 && (
              <div className="px-4 py-10 text-center">
                <UserRound size={20} className="mx-auto text-slate-600" />
                <p className="mt-3 text-sm font-medium text-slate-300">No people found</p>
                <p className="mt-1 text-xs text-slate-600">Try another name or email address.</p>
              </div>
            )}
            {startError && (
              <p role="alert" className="mx-2 rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-3 text-xs leading-5 text-rose-200">
                {startError}
              </p>
            )}
            {!hasSearch && (
              <p className="px-3 py-5 text-center text-xs text-slate-600">Type at least 2 characters to search people.</p>
            )}
            {hasSearch && !search.loading && !search.error && search.users.map((result) => (
              <SearchResult
                key={result.id}
                user={result}
                starting={startingRecipientId === result.id}
                onSelect={onSelectUser}
              />
            ))}
          </div>
        ) : conversationsLoading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <LoaderCircle size={15} className="animate-spin text-[#7895fa]" /> Loading conversations
          </div>
        ) : conversationsError ? (
          <div className="mx-1 mt-2 rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-4">
            <p className="text-sm font-medium text-rose-200">Couldn’t load conversations</p>
            <p className="mt-1 text-xs leading-5 text-rose-200/60">{conversationsError}</p>
            <button type="button" onClick={retryConversations} className="mt-3 text-xs font-semibold text-rose-200 underline decoration-rose-200/30 underline-offset-4">
              Try again
            </button>
          </div>
        ) : conversations.length > 0 ? (
          <div className="space-y-1">
            {conversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                currentUserId={user.id}
                active={conversation.id === activeConversationId}
                onSelect={onSelectConversation}
              />
            ))}
          </div>
        ) : (
          <div className="mx-1 mt-3 rounded-2xl border border-dashed border-white/[0.09] px-5 py-7 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-[15px] bg-white/[0.045] text-slate-500">
              <MessageSquareText size={19} />
            </span>
            <p className="mt-4 text-[13px] font-semibold text-slate-300">No conversations yet</p>
            <p className="mx-auto mt-1.5 max-w-[220px] text-xs leading-5 text-slate-600">
              Search for someone to start a private conversation.
            </p>
            <button type="button" onClick={() => inputRef.current?.focus()} className="mt-4 text-xs font-semibold text-[#89a4ff] transition hover:text-blue-200">
              Find people <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </section>

      <footer className="border-t border-white/[0.07] p-4 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3">
          <span className="relative">
            <Avatar name={user.name} avatar={user.avatar} sizeClassName="size-10" />
            <span className={`absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-[#0e1524] ${user.online ? "bg-emerald-400" : "bg-slate-600"}`} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-slate-200">{user.name}</p>
            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          </div>
          {showLogout && (
            <button
              type="button"
              onClick={onLogout}
              disabled={logoutBusy}
              aria-busy={logoutBusy}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-rose-300/25 bg-rose-400/[0.08] px-3 text-xs font-semibold text-rose-100 transition hover:border-rose-200/40 hover:bg-rose-400/[0.15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200 disabled:cursor-wait disabled:opacity-60"
            >
              {logoutBusy
                ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />
                : <LogOut aria-hidden="true" size={16} />}
              <span>{logoutBusy ? "Signing out…" : "Sign Out"}</span>
            </button>
          )}
        </div>
        {logoutError && <p role="alert" className="mt-2 text-xs leading-5 text-rose-300">{logoutError}</p>}
      </footer>
    </aside>
  );
}
