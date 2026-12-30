import { Check, CheckCheck } from "lucide-react";

export function MessageBubble({ message, isOwnMessage }) {
  return (
    <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
      <article className={`max-w-[min(78%,520px)] rounded-2xl px-4 py-3 ${isOwnMessage ? "rounded-br-md bg-[#3158db] text-white" : "rounded-bl-md border border-white/[0.07] bg-[#151e30] text-slate-200"}`}>
        <p className="whitespace-pre-wrap break-words text-[13px] leading-6">{message.text}</p>
        {message.createdAt && (
          <span className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${isOwnMessage ? "text-blue-100/65" : "text-slate-500"}`}>
            <time dateTime={message.createdAt}>
              {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(message.createdAt))}
            </time>
            {isOwnMessage && (
              <span title={`Message ${message.status}`} aria-label={`Message ${message.status}`}>
                {message.status === "sent" ? <Check size={12} /> : <CheckCheck size={13} className={message.status === "read" ? "text-blue-100" : ""} />}
              </span>
            )}
          </span>
        )}
      </article>
    </div>
  );
}
