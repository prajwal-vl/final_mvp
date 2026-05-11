"use client";

import { useState, useRef, useEffect } from "react";
import { useUser } from "@clerk/nextjs";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  cited_sources?: Array<{ chunk_id: string; source_url: string; title: string }>;
}

interface SSEEvent {
  type: string;
  content?: string;
  tool?: string;
  description?: string;
  tool_call_id?: string;
  status?: string;
  thread_id?: string;
  cited_sources?: Array<{ chunk_id: string; source_url: string; title: string }>;
  message?: string;
  error?: string;
}

export default function ChatPage() {
  const { user, isLoaded } = useUser();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<SSEEvent | null>(null);
  const [pendingThreadId, setPendingThreadId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  async function sendMessage() {
    if (!input.trim() || !user) return;
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsStreaming(true);
    setPendingApproval(null);

    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getToken()}` },
      body: JSON.stringify({ prompt: input, threadId }),
    });

    if (!res.ok) return;
    setIsStreaming(true);

    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    let assistantId = crypto.randomUUID();
    let assistantContent = "";

    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "" },
    ]);

    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = decoder.decode(value);
      const lines = text.split("\n\n");
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data: SSEEvent = JSON.parse(line.slice(6));
        if (data.type === "token" && data.content) {
          assistantContent += data.content;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: assistantContent } : m))
          );
        }
        if (data.type === "done" && data.thread_id) {
          setThreadId(data.thread_id);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, cited_sources: data.cited_sources }
                : m
            )
          );
        }
        if (data.type === "approval_required") {
          setPendingApproval(data);
          setPendingThreadId(data.thread_id || null);
        }
        if (data.type === "error") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content + "\n[Error: " + data.error + "]" }
                : m
            )
          );
        }
      }
    }
    setIsStreaming(false);
  }

  async function handleApproval(action: "approve" | "reject") {
    if (!pendingApproval?.tool_call_id) return;
    await fetch("/api/agent/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user?.getToken()}` },
      body: JSON.stringify({ tool_call_id: pendingApproval.tool_call_id, action, thread_id: pendingThreadId }),
    });
    setPendingApproval(null);
  }

  if (!isLoaded) return <div className="p-8 text-gray-500">Loading...</div>;
  if (!user) return <div className="p-8 text-red-500">Please sign in to use Athene AI.</div>;

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Athene AI</h1>
          <p className="text-sm text-gray-500">Enterprise Intelligence</p>
        </div>
        <div className="text-sm text-gray-600">{user.primaryEmailAddress?.emailAddress}</div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 max-w-4xl mx-auto w-full">
        {messages.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <div className="text-4xl mb-4">🔍</div>
            <p className="text-lg">Ask me anything about your org's documents</p>
            <p className="text-sm mt-2">Emails, calendar, Drive, SharePoint, Jira and more</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-xl rounded-xl px-4 py-3 ${
              msg.role === "user" ? "bg-blue-600 text-white" : "bg-white border shadow-sm"
            }`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              {msg.cited_sources && msg.cited_sources.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <p className="text-xs font-medium text-gray-500 mb-2">Sources:</p>
                  <div className="flex flex-wrap gap-2">
                    {msg.cited_sources.map((s, i) => (
                      <a key={i} href={s.source_url} target="_blank" rel="noopener noreferrer"
                        className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-700 hover:bg-gray-200 transition">
                        📄 {s.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {isStreaming && messages.at(-1)?.role === "user" && (
          <div className="flex justify-start">
            <div className="bg-white border rounded-xl px-4 py-3 shadow-sm">
              <div className="flex gap-1"><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" /><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay:"0.15s"}} /><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay:"0.3s"}} /></div>
            </div>
          </div>
        )}
      </div>

      {pendingApproval && (
        <div className="bg-amber-50 border-t border-amber-200 px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <p className="text-sm font-medium text-amber-900">Approval Required: {pendingApproval.tool}</p>
            <p className="text-sm text-amber-700 mt-1">{pendingApproval.description}</p>
            <div className="flex gap-3 mt-3">
              <button onClick={() => handleApproval("approve")} className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700">Approve</button>
              <button onClick={() => handleApproval("reject")} className="px-4 py-2 bg-gray-200 text-gray-800 text-sm rounded-lg hover:bg-gray-300">Reject</button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border-t px-6 py-4">
        <div className="max-w-4xl mx-auto flex gap-3">
          <input value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Ask about your documents, emails, calendar..."
            className="flex-1 border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isStreaming} />
          <button onClick={sendMessage} disabled={isStreaming || !input.trim()}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
            {isStreaming ? "..." : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
