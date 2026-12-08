import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bot, Loader2, MessageSquare, Send, X } from "lucide-react";
import {
  getChatbotReply,
  getInitialChatbotMessage,
  type ChatMessage,
  type GuidedStep,
} from "@/services/chatbot.service";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/utils/cn";

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function HelpChatbot() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    getInitialChatbotMessage(role),
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [guidedStep, setGuidedStep] = useState<GuidedStep>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const hasGroq = Boolean(import.meta.env.VITE_GROQ_API_KEY);

  useEffect(() => {
    setMessages([getInitialChatbotMessage(role)]);
    setGuidedStep(null);
  }, [role]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await getChatbotReply(trimmed, guidedStep);
      setGuidedStep(res.nextStep);
      const botMsg: ChatMessage = {
        id: `b-${Date.now()}`,
        sender: "bot",
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        actionLabel: res.actionLabel,
        actionRoute: res.actionRoute,
        quickReplies: res.quickReplies,
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[1150]">
      {open ? (
        <div className="flex h-[510px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#09090b] shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#111318] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold leading-tight">
                  {role === "rider"
                    ? "Rydr Driver Assistant"
                    : role === "admin"
                      ? "Rydr Ops Assistant"
                      : "Rydr Assistant"}
                </p>
                <p className="text-[10px] text-zinc-400">
                  {hasGroq ? "Groq AI + Live Telemetry" : "Smart Guided Help"}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close help chat"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#09090b] p-3.5 text-sm"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col",
                  msg.sender === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs",
                    msg.sender === "user"
                      ? "rounded-br-sm bg-[#FACC15] font-medium text-zinc-950"
                      : "rounded-bl-sm border border-white/10 bg-[#14171f] text-zinc-100"
                  )}
                >
                  <p>{renderFormattedText(msg.text)}</p>
                  {msg.actionLabel && msg.actionRoute && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(msg.actionRoute!);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] px-3 py-1.5 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-yellow-300 cursor-pointer"
                    >
                      {msg.actionLabel}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {msg.sender === "bot" && msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => void sendMessage(qr)}
                        className="cursor-pointer rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#FACC15] hover:text-[#FACC15]"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
                Thinking...
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-[#111318] p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rides, ETA, fares, or guest booking..."
              className="flex-1 rounded-xl border border-white/15 bg-[#181b24] px-3 py-2 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-[#FACC15]"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-zinc-950 transition-colors hover:bg-yellow-300 disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full bg-[#09090B] px-4 py-3 text-sm font-semibold text-white shadow-xl ring-1 ring-white/15 transition-transform hover:scale-105 hover:bg-[#FACC15] hover:text-zinc-950 cursor-pointer"
        >
          <MessageSquare className="h-4 w-4 text-[#FACC15] group-hover:text-zinc-950" />
          <span>Help &amp; AI</span>
        </button>
      )}
    </div>
  );
}
