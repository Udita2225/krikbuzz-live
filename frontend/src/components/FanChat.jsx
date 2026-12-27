import { useEffect, useState, useRef } from "react";

import {
  MessageCircle,
  Send,
  ShieldCheck,
  LoaderCircle
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function FanChat({
  matchId = "demo",
  auth,
  onLogin
}) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [fetchError, setFetchError] = useState("");

  const chatContainer = useRef(null);

  useEffect(() => {
    let active = true;

    async function fetchMessages() {
      try {
        const response = await fetch(
          `${API_URL}/api/matches/${matchId}/chat`
        );

        if (!response.ok) {
          throw new Error("Unable to load chat");
        }

        const data = await response.json();

        if (active) {
          setMessages(data);
          setFetchError("");
        }
      } catch (err) {
        if (active) setFetchError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchMessages();

    const timer = setInterval(fetchMessages, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [matchId]);

  const lastMessageId =
    messages[messages.length - 1]?.id;

  useEffect(() => {
    if (chatContainer.current) {
      chatContainer.current.scrollTop =
        chatContainer.current.scrollHeight;
    }
  }, [lastMessageId]);

  async function sendMessage(event) {
    event.preventDefault();

    if (!auth.user) {
      onLogin();
      return;
    }

    if (!message.trim() || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/matches/${matchId}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${auth.token}`
          },
          body: JSON.stringify({
            message: message.trim()
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.reason
            ? `${data.message} ${data.reason}`
            : data.message
        );
      }

      setMessages(previous => {
        if (previous.some(m => m.id === data.chat.id)) {
          return previous;
        }

        return [...previous, data.chat].slice(-50);
      });

      setMessage("");

    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <div className="flex items-center justify-between">
        <MessageCircle className="text-blue-400" />

        <div className="flex items-center gap-1 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          AI Moderated
        </div>
      </div>

      <h3 className="mt-3 text-lg font-semibold">
        Fan Chat
      </h3>

      <p className="mt-1 text-sm text-slate-400">
        Discuss every moment of the match.
      </p>

      <div
        ref={chatContainer}
        role="log"
        aria-label="Fan chat messages"
        className="mt-4 h-64 space-y-3 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/50 p-3"
      >

        {loading && (
          <div className="flex justify-center py-8">
            <LoaderCircle className="animate-spin text-blue-400" />
          </div>
        )}

        {fetchError && (
          <p className="text-sm text-red-400">
            {fetchError}
          </p>
        )}

        {!loading &&
          !fetchError &&
          messages.length === 0 && (
            <div className="py-12 text-center">
              <MessageCircle className="mx-auto mb-2 text-slate-600" />

              <p className="text-sm text-slate-400">
                No messages yet
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Start the conversation!
              </p>
            </div>
          )}

        {messages.map(chat => {
          const isOwn =
            chat.user_id === auth.user?.id;

          return (
            <div
              key={chat.id}
              className={`flex ${
                isOwn ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-xl p-3 ${
                  isOwn
                    ? "bg-blue-500/15 border border-blue-500/30"
                    : "bg-slate-800"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">

                  <span className="text-xs font-semibold text-blue-400">
                    {isOwn ? "You" : chat.name}
                  </span>

                  <span className="text-xs text-slate-500">
                    {new Date(chat.created_at)
                      .toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                  </span>

                </div>

                <p className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-200">
                  {chat.message}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={sendMessage}
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          aria-label="Chat message"
          value={message}
          onChange={event => setMessage(event.target.value)}
          maxLength={500}
          disabled={!auth.user || sending}
          placeholder={
            auth.user
              ? "Share your thoughts..."
              : "Login to join the chat"
          }
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-sm outline-none focus:border-blue-500 disabled:opacity-60"
        />

        <button
          type="submit"
          aria-label={
            auth.user ? "Send message" : "Login to chat"
          }
          disabled={
            sending ||
            (Boolean(auth.user) && !message.trim())
          }
          className="flex shrink-0 items-center justify-center rounded-xl bg-blue-500 px-4 text-white hover:bg-blue-400 disabled:opacity-50"
        >
          {sending ? (
            <LoaderCircle className="h-5 w-5 animate-spin" />
          ) : auth.user ? (
            <Send className="h-5 w-5" />
          ) : (
            "Login"
          )}
        </button>
      </form>

      {sending && (
        <p role="status" className="mt-2 text-xs text-slate-400">
          AI is checking your message...
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="mt-3 flex justify-between gap-2 text-xs text-slate-500">
        <span>Keep the conversation respectful.</span>
        <span>{message.length}/500</span>
      </div>

    </section>
  );
}