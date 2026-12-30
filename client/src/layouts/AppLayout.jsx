import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { conversationsApi } from "../api/conversationsApi.js";
import { ChatWorkspace } from "../components/ChatWorkspace.jsx";
import { ContactDetails } from "../components/ContactDetails.jsx";
import { ConversationSidebar } from "../components/ConversationSidebar.jsx";
import { SidebarRail } from "../components/SidebarRail.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useSocket } from "../context/SocketContext.jsx";
import { useUserSearch } from "../hooks/useUserSearch.js";

function messageOrder(message) {
  const timestamp = new Date(message.createdAt).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function mergeMessages(...groups) {
  const statusRank = { sent: 0, delivered: 1, read: 2 };
  const messages = new Map();
  for (const group of groups) {
    for (const message of group) {
      const current = messages.get(message.id);
      if (!current) {
        messages.set(message.id, message);
        continue;
      }

      const newestStatus = (statusRank[current.status] ?? -1) > (statusRank[message.status] ?? -1)
        ? current.status
        : message.status;
      messages.set(message.id, { ...current, ...message, status: newestStatus });
    }
  }
  return [...messages.values()].sort((left, right) =>
    messageOrder(left) - messageOrder(right) || left.id.localeCompare(right.id)
  );
}

function conversationOrder(conversation) {
  const timestamp = new Date(conversation.lastMessage?.createdAt ?? conversation.updatedAt).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function sortConversations(conversations) {
  return [...conversations].sort((left, right) =>
    conversationOrder(right) - conversationOrder(left)
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { socket, connected } = useSocket();
  const search = useUserSearch();
  const searchInputRef = useRef(null);
  const activeConversationIdRef = useRef(null);
  const historyRequestId = useRef(0);
  const typingState = useRef({ conversationId: null, timer: null, active: false, lastSentAt: 0 });
  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState("");
  const [activeConversation, setActiveConversation] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState("");
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextMessageCursor, setNextMessageCursor] = useState(null);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [typing, setTyping] = useState(false);
  const [startError, setStartError] = useState("");
  const [startingRecipientId, setStartingRecipientId] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(() =>
    window.matchMedia("(max-width: 767px)").matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const updateViewport = (event) => setIsMobileLayout(event.matches);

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

  const activeConversationId = activeConversation?.id ?? null;
  activeConversationIdRef.current = activeConversationId;

  const upsertConversation = useCallback((conversation) => {
    if (!conversation) return;
    setConversations((current) => sortConversations([
      conversation,
      ...current.filter((item) => item.id !== conversation.id)
    ]));
    setActiveConversation((current) => current?.id === conversation.id
      ? {
          ...current,
          ...conversation,
          participant: { ...current.participant, ...conversation.participant }
        }
      : current);
  }, []);

  const loadConversations = useCallback(async () => {
    setConversationsError("");
    setConversationsLoading(true);
    try {
      const { conversations: loaded } = await conversationsApi.list();
      setConversations((current) => {
        const byId = new Map(loaded.map((conversation) => [conversation.id, conversation]));
        for (const existing of current) {
          const serverVersion = byId.get(existing.id);
          if (!serverVersion || conversationOrder(existing) > conversationOrder(serverVersion)) {
            byId.set(existing.id, existing);
          }
        }
        return sortConversations([...byId.values()]);
      });
    } catch (error) {
      setConversationsError(error.message);
    } finally {
      setConversationsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId, { cursor, prepend = false, quiet = false } = {}) => {
    const requestId = ++historyRequestId.current;
    if (!quiet) {
      setMessagesError("");
      if (cursor) setLoadingOlderMessages(true);
      else setMessagesLoading(true);
    }

    try {
      const result = await conversationsApi.messages(conversationId, { cursor });
      if (activeConversationIdRef.current !== conversationId || requestId !== historyRequestId.current) return;

      setMessages((current) => prepend
        ? mergeMessages(result.messages, current)
        : mergeMessages(current, result.messages));
      setHasMoreMessages(result.hasMore);
      setNextMessageCursor(result.nextCursor);
      if (result.conversation) upsertConversation(result.conversation);
    } catch (error) {
      if (activeConversationIdRef.current === conversationId && requestId === historyRequestId.current) {
        setMessagesError(error.message);
      }
    } finally {
      if (requestId === historyRequestId.current) {
        setMessagesLoading(false);
        setLoadingOlderMessages(false);
      }
    }
  }, [upsertConversation]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useLayoutEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      setMessagesError("");
      setMessagesLoading(false);
      setHasMoreMessages(false);
      setNextMessageCursor(null);
      setTyping(false);
      return undefined;
    }

    setMessages([]);
    setMessagesError("");
    setHasMoreMessages(false);
    setNextMessageCursor(null);
    void loadMessages(activeConversationId);
    return () => {
      historyRequestId.current += 1;
    };
  }, [activeConversationId, loadMessages]);

  useEffect(() => {
    if (!socket) return undefined;

    function onNewMessage({ message, conversation }) {
      upsertConversation(conversation);
      if (activeConversationIdRef.current === message.conversationId) {
        setMessages((current) => mergeMessages(current, [message]));
      }

      if (message.recipientId === user.id) {
        socket.emit("message:delivered", {
          conversationId: message.conversationId,
          messageId: message.id
        });
        if (
          activeConversationIdRef.current === message.conversationId
          && document.visibilityState === "visible"
        ) {
          socket.emit("message:read", {
            conversationId: message.conversationId,
            messageId: message.id
          });
        }
      }
    }

    function onMessageStatus({ conversationId, messageIds, status }) {
      if (activeConversationIdRef.current !== conversationId) return;
      const changedIds = new Set(messageIds);
      setMessages((current) => current.map((message) => changedIds.has(message.id)
        ? { ...message, status }
        : message));
    }

    function onConversationUpdated(conversation) {
      upsertConversation(conversation);
    }

    function onTypingUpdate(update) {
      if (update.userId !== user.id && update.conversationId === activeConversationIdRef.current) {
        setTyping(update.isTyping);
      }
    }

    function onPresenceUpdate(update) {
      setConversations((current) => current.map((conversation) =>
        conversation.participant.id === update.userId
          ? { ...conversation, participant: { ...conversation.participant, online: update.online, lastSeen: update.lastSeen ?? conversation.participant.lastSeen } }
          : conversation
      ));
      setActiveConversation((current) => current?.participant.id === update.userId
        ? { ...current, participant: { ...current.participant, online: update.online, lastSeen: update.lastSeen ?? current.participant.lastSeen } }
        : current);
    }

    socket.on("message:new", onNewMessage);
    socket.on("messages:status", onMessageStatus);
    socket.on("conversation:updated", onConversationUpdated);
    socket.on("typing:update", onTypingUpdate);
    socket.on("presence:update", onPresenceUpdate);

    return () => {
      socket.off("message:new", onNewMessage);
      socket.off("messages:status", onMessageStatus);
      socket.off("conversation:updated", onConversationUpdated);
      socket.off("typing:update", onTypingUpdate);
      socket.off("presence:update", onPresenceUpdate);
    };
  }, [socket, upsertConversation, user.id]);

  useEffect(() => {
    if (!socket || !connected) return undefined;
    const conversationId = activeConversationId;
    if (!conversationId) return undefined;

    socket.emit("conversation:join", { conversationId }, (response) => {
      if (!response?.ok && activeConversationIdRef.current === conversationId) {
        setMessagesError(response?.error?.message ?? "Couldn’t join this conversation");
      }
    });

    return () => {
      if (socket.connected) socket.emit("conversation:leave", { conversationId });
    };
  }, [activeConversationId, connected, socket]);

  useEffect(() => {
    if (!socket) return undefined;

    function onConnect() {
      void loadConversations();
      const conversationId = activeConversationIdRef.current;
      if (conversationId) void loadMessages(conversationId, { quiet: true });
    }

    function onVisibilityChange() {
      const conversationId = activeConversationIdRef.current;
      if (document.visibilityState === "visible" && conversationId) {
        void loadMessages(conversationId, { quiet: true });
      }
    }

    socket.on("connect", onConnect);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      socket.off("connect", onConnect);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadConversations, loadMessages, socket]);

  const stopTyping = useCallback((conversationId = typingState.current.conversationId) => {
    const current = typingState.current;
    if (current.timer) window.clearTimeout(current.timer);
    if (current.active && conversationId && socket?.connected) {
      socket.emit("typing:stop", { conversationId });
    }
    typingState.current = { conversationId: null, timer: null, active: false, lastSentAt: 0 };
  }, [socket]);

  useEffect(() => {
    if (connected) return;
    if (typingState.current.timer) window.clearTimeout(typingState.current.timer);
    typingState.current = { conversationId: null, timer: null, active: false, lastSentAt: 0 };
  }, [connected]);

  const handleTyping = useCallback((text) => {
    setSendError("");
    const conversationId = activeConversationIdRef.current;
    if (!socket?.connected || !conversationId) return;

    const current = typingState.current;
    if (current.conversationId && current.conversationId !== conversationId) {
      stopTyping(current.conversationId);
    }
    if (!text.trim()) {
      stopTyping(conversationId);
      return;
    }

    const wasActive = typingState.current.active;
    const now = Date.now();
    if (!wasActive || now - typingState.current.lastSentAt >= 2000) {
      socket.emit("typing:start", { conversationId });
    }
    if (typingState.current.timer) window.clearTimeout(typingState.current.timer);
    typingState.current = {
      conversationId,
      active: true,
      lastSentAt: (!wasActive || now - current.lastSentAt >= 2000) ? now : current.lastSentAt,
      timer: window.setTimeout(() => stopTyping(conversationId), 2500)
    };
  }, [socket, stopTyping]);

  useEffect(() => () => stopTyping(), [activeConversationId, stopTyping]);

  function focusPeopleSearch() {
    setActiveConversation(null);
    setDetailsOpen(false);
    searchInputRef.current?.focus();
  }

  function showMessages() {
    setActiveConversation(null);
    setDetailsOpen(false);
  }

  function selectConversation(conversation) {
    setActiveConversation(conversation);
    setDetailsOpen(false);
    setSendError("");
  }

  async function startConversation(person) {
    setStartError("");
    setStartingRecipientId(person.id);
    try {
      const { conversation } = await conversationsApi.start(person.id);
      upsertConversation(conversation);
      setActiveConversation(conversation);
      setDetailsOpen(false);
      search.setQuery("");
    } catch (error) {
      setStartError(error.message);
    } finally {
      setStartingRecipientId("");
    }
  }

  async function sendMessage(text) {
    if (!activeConversationId) return false;
    setSendError("");
    setSending(true);
    try {
      const result = await conversationsApi.sendMessage(activeConversationId, text);
      setMessages((current) => mergeMessages(current, [result.message]));
      upsertConversation(result.conversation);
      return true;
    } catch (error) {
      setSendError(error.message);
      return false;
    } finally {
      setSending(false);
    }
  }

  function retryMessages() {
    if (activeConversationId) void loadMessages(activeConversationId);
  }

  function loadOlderMessages() {
    if (activeConversationId && nextMessageCursor) {
      void loadMessages(activeConversationId, { cursor: nextMessageCursor, prepend: true });
    }
  }

  async function handleLogout() {
    setLogoutError("");
    setLogoutBusy(true);
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setLogoutBusy(false);
    }
  }

  return (
    <main className="flex h-[100dvh] min-h-0 overflow-hidden bg-[#090f1b] font-sans text-slate-100 selection:bg-[#4169e8]/35">
      <SidebarRail user={user} onFindPeople={focusPeopleSearch} onShowMessages={showMessages} />
      <div className={`${activeConversation ? "hidden md:flex" : "flex"} min-h-0 w-full shrink-0 flex-col md:w-auto`}>
        <ConversationSidebar
          user={user}
          search={search}
          inputRef={searchInputRef}
          conversations={conversations}
          conversationsLoading={conversationsLoading}
          conversationsError={conversationsError}
          retryConversations={loadConversations}
          activeConversationId={activeConversationId}
          onSelectConversation={selectConversation}
          onSelectUser={startConversation}
          startingRecipientId={startingRecipientId}
          startError={startError}
          onLogout={handleLogout}
          logoutBusy={logoutBusy}
          logoutError={logoutError}
          showLogout={!isMobileLayout || !activeConversation}
        />
      </div>
      <div className={`${activeConversation ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-1`}>
        <ChatWorkspace
          user={user}
          contact={activeConversation?.participant ?? null}
          messages={messages}
          messagesLoading={messagesLoading}
          messagesError={messagesError}
          onRetryMessages={retryMessages}
          hasMoreMessages={hasMoreMessages}
          loadingOlderMessages={loadingOlderMessages}
          onLoadOlderMessages={loadOlderMessages}
          sending={sending}
          sendError={sendError}
          onSendMessage={sendMessage}
          onTyping={handleTyping}
          typing={typing}
          connected={connected}
          detailsOpen={detailsOpen}
          onFindPeople={focusPeopleSearch}
          onBack={showMessages}
          onToggleDetails={() => setDetailsOpen((open) => !open)}
          showMobileLogout={isMobileLayout && Boolean(activeConversation)}
          onLogout={handleLogout}
          logoutBusy={logoutBusy}
          logoutError={logoutError}
        />
      </div>
      {activeConversation && detailsOpen && (
        <ContactDetails
          contact={activeConversation.participant}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </main>
  );
}
