"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import AppSidebar, { SidebarView } from "@/components/AppSidebar";
import AnalyzeResume from "@/components/AnalyzeResume";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import {
    Plus,
    ChevronDown,
    ArrowUp,
    Sparkles,
    Brain,
    MessageSquare,
} from "lucide-react";

const API = "http://localhost:8000";

/* ── Mode dropdown ───────────────────────────────────────────────── */
type ChatMode = "normal" | "thinking";
const modeOptions: {
    value: ChatMode;
    label: string;
    icon: React.FC<{ className?: string }>;
    desc: string;
}[] = [
    { value: "normal",   label: "Normal",   icon: Sparkles, desc: "Fast, concise responses" },
    { value: "thinking", label: "Thinking", icon: Brain,    desc: "Deep reasoning mode" },
];

/* ── Message type ────────────────────────────────────────────────── */
interface Message {
    role: "user" | "assistant";
    content: string;
}

/* ── Main page ───────────────────────────────────────────────────── */
export default function TryPage() {
    const [mobileOpen,  setMobileOpen]  = useState(false);
    const [activeView,  setActiveView]  = useState<SidebarView>("new-chat");
    const [activeChatId, setActiveChatId] = useState<string | null>(null);
    const [messages,    setMessages]    = useState<Message[]>([]);
    const [sidebarRefreshKey, setSidebarRefreshKey] = useState(0);

    /* Load an existing chat when user clicks it in the sidebar.
       The conversation's category decides which view to switch to. */
    const handleChatSelect = useCallback(async (id: string) => {
        try {
            const res = await fetch(`${API}/api/conversations/${id}`);
            if (!res.ok) return;
            const data = await res.json();
            const category: string = data.category ?? "chat";

            setActiveChatId(id);
            if (category === "resume") {
                setActiveView("analyze-resume");
                // AnalyzeResume component loads its own history from activeChatId
                setMessages([]);
            } else {
                setActiveView("new-chat");
                setMessages(
                    (data.messages ?? []).map((m: { role: string; content: string }) => ({
                        role: m.role as "user" | "assistant",
                        content: m.content,
                    }))
                );
            }
        } catch { /* backend offline */ }
    }, []);

    /* Start a brand-new chat */
    const handleNewChat = useCallback(() => {
        setActiveChatId(null);
        setMessages([]);
        setActiveView("new-chat");
    }, []);

    /* Reset when entering the Resume Analyzer from its sidebar button */
    const handleResumeView = useCallback(() => {
        setActiveChatId(null);
        setMessages([]);
        setActiveView("analyze-resume");
    }, []);

    return (
        <div className="flex h-screen overflow-hidden bg-white dark:bg-gray-950 text-gray-900 dark:text-white">
                <AppSidebar
                    mobileOpen={mobileOpen}
                    onMobileClose={() => setMobileOpen(false)}
                    activeView={activeView}
                    onViewChange={(v) => {
                        if (v === "new-chat")        handleNewChat();
                        else if (v === "analyze-resume") handleResumeView();
                        else                         setActiveView(v);
                    }}
                    activeChatId={activeChatId}
                    onChatSelect={handleChatSelect}
                    refreshKey={sidebarRefreshKey}
                />

                <main className="flex flex-col flex-1 min-w-0 overflow-hidden">
                    {activeView === "new-chat" && (
                        <NewChatView
                            activeChatId={activeChatId}
                            setActiveChatId={setActiveChatId}
                            messages={messages}
                            setMessages={setMessages}
                            onSidebarRefresh={() => setSidebarRefreshKey(k => k + 1)}
                        />
                    )}
                    {activeView === "analyze-resume" && (
                        <AnalyzeResume
                            activeChatId={activeChatId}
                            setActiveChatId={setActiveChatId}
                            onSidebarRefresh={() => setSidebarRefreshKey(k => k + 1)}
                        />
                    )}
                    {(activeView === "create-notebook" || activeView === "analyze-documents") && (
                        <div className="flex flex-1 items-center justify-center text-gray-400 dark:text-gray-600 text-sm">
                            {activeView.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())} — coming soon
                        </div>
                    )}
                </main>
        </div>
    );
}

/* ── New Chat view ───────────────────────────────────────────────── */
function NewChatView({
    activeChatId,
    setActiveChatId,
    messages,
    setMessages,
    onSidebarRefresh,
}: {
    activeChatId:    string | null;
    setActiveChatId: (id: string | null) => void;
    messages:        Message[];
    setMessages:     (msgs: Message[]) => void;
    onSidebarRefresh:() => void;
}) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    return (
        <div className="flex flex-col flex-1 overflow-hidden">
            {/* Empty state */}
            {messages.length === 0 && (
                <div className="flex flex-col flex-1 items-center justify-center gap-4 px-6 select-none">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 flex items-center justify-center shadow-sm">
                        <MessageSquare className="w-7 h-7 text-indigo-500 dark:text-indigo-400" />
                    </div>
                    <div className="text-center">
                        <p className="text-lg font-semibold text-gray-800 dark:text-gray-100">
                            How can I help you today?
                        </p>
                        <p className="mt-1 text-sm text-gray-400 dark:text-gray-500">
                            Ask a question, upload a document, or start a conversation.
                        </p>
                    </div>
                </div>
            )}

            {/* Message list */}
            {messages.length > 0 && (
                <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
                    {messages.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className={[
                                "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                                msg.role === "user"
                                    ? "bg-indigo-600 text-white rounded-br-sm whitespace-pre-wrap"
                                    : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 rounded-bl-sm",
                            ].join(" ")}>
                                {msg.role === "user"
                                    ? msg.content
                                    : <MarkdownRenderer content={msg.content} />
                                }
                            </div>
                        </div>
                    ))}
                    <div ref={bottomRef} />
                </div>
            )}

            {/* Chat input */}
            <div className="shrink-0 px-4 pb-5 pt-2">
                <ChatInput
                    activeChatId={activeChatId}
                    setActiveChatId={setActiveChatId}
                    messages={messages}
                    setMessages={setMessages}
                    onSidebarRefresh={onSidebarRefresh}
                />
            </div>
        </div>
    );
}

/* ── Chat input box ──────────────────────────────────────────────── */
function ChatInput({
    activeChatId,
    setActiveChatId,
    messages,
    setMessages,
    onSidebarRefresh,
}: {
    activeChatId:    string | null;
    setActiveChatId: (id: string | null) => void;
    messages:        Message[];
    setMessages:     (msgs: Message[]) => void;
    onSidebarRefresh:() => void;
}) {
    const [text,       setText]      = useState("");
    const [mode,       setMode]      = useState<ChatMode>("normal");
    const [menuOpen,   setMenuOpen]  = useState(false);
    const [sending,    setSending]   = useState(false);
    const fileRef      = useRef<HTMLInputElement>(null);
    const menuRef      = useRef<HTMLDivElement>(null);
    const textareaRef  = useRef<HTMLTextAreaElement>(null);

    /* Close mode dropdown on outside click */
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    /* Auto-grow textarea */
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = Math.min(el.scrollHeight, 200) + "px";
    }, [text]);

    const handleSend = async () => {
        const prompt = text.trim();
        if (!prompt || sending) return;
        setText("");
        setSending(true);

        // Optimistically add user message
        const nextMessages: Message[] = [...messages, { role: "user", content: prompt }];
        setMessages(nextMessages);

        try {
            // 1. Ensure we have a conversation
            let cid = activeChatId;
            if (!cid) {
                const res = await fetch(`${API}/api/conversations`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ title: "New Chat" }),
                });
                const conv = await res.json();
                cid = conv.id;
                setActiveChatId(cid);
            }

            // 2. Send message (non-streaming for simplicity in initial wiring)
            const res = await fetch(`${API}/api/conversations/${cid}/messages`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: prompt, stream: false }),
            });

            if (res.ok) {
                const reply = await res.json();
                setMessages([...nextMessages, { role: "assistant", content: reply.content }]);
                // Refresh sidebar chat list (auto-named title now set)
                onSidebarRefresh();
            }
        } catch {
            setMessages([
                ...nextMessages,
                { role: "assistant", content: "⚠️ Could not reach the backend. Is it running on port 8000?" },
            ]);
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const ActiveModeIcon = modeOptions.find(m => m.value === mode)!.icon;

    return (
        <div className="relative w-full max-w-3xl mx-auto rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg shadow-black/5 dark:shadow-black/30">

            {/* Textarea */}
            <textarea
                ref={textareaRef}
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={sending ? "Thinking…" : "Ask for anything"}
                disabled={sending}
                rows={1}
                className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-sm text-gray-800 dark:text-gray-100
                           placeholder:text-gray-400 dark:placeholder:text-gray-500
                           focus:outline-none leading-relaxed min-h-[48px] max-h-[200px]
                           disabled:opacity-60"
            />

            {/* Bottom toolbar */}
            <div className="flex items-center gap-2 px-3 pb-3 pt-1">

                {/* Upload button */}
                <Tooltip text="Upload files, images, documents">
                    <button
                        onClick={() => fileRef.current?.click()}
                        aria-label="Upload files"
                        className="flex items-center justify-center w-8 h-8 rounded-lg
                                   text-gray-500 dark:text-gray-400
                                   hover:bg-gray-100 dark:hover:bg-gray-800
                                   hover:text-indigo-600 dark:hover:text-indigo-400
                                   transition-colors duration-150"
                    >
                        <Plus className="w-4 h-4" />
                    </button>
                </Tooltip>
                <input ref={fileRef} type="file" multiple className="sr-only" accept="*/*" />

                {/* Mode dropdown */}
                <div className="relative" ref={menuRef}>
                    <Tooltip text="Switch between Normal and Thinking mode">
                        <button
                            onClick={() => setMenuOpen(v => !v)}
                            aria-label="Select mode"
                            aria-expanded={menuOpen}
                            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium
                                       text-gray-500 dark:text-gray-400
                                       hover:bg-gray-100 dark:hover:bg-gray-800
                                       hover:text-indigo-600 dark:hover:text-indigo-400
                                       border border-gray-200 dark:border-gray-700
                                       transition-colors duration-150"
                        >
                            <ActiveModeIcon className="w-3.5 h-3.5" />
                            <span className="capitalize">{mode}</span>
                            <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${menuOpen ? "rotate-180" : ""}`} />
                        </button>
                    </Tooltip>

                    {menuOpen && (
                        <div className="absolute bottom-full left-0 mb-2 w-48 rounded-xl border border-gray-200 dark:border-gray-700
                                        bg-white dark:bg-gray-900 shadow-xl shadow-black/10 dark:shadow-black/40
                                        overflow-hidden py-1 z-50">
                            {modeOptions.map(opt => {
                                const Icon = opt.icon;
                                const isActive = mode === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        onClick={() => { setMode(opt.value); setMenuOpen(false); }}
                                        className={[
                                            "w-full flex items-start gap-3 px-3 py-2.5 text-left transition-colors duration-100",
                                            isActive
                                                ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400"
                                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800",
                                        ].join(" ")}
                                    >
                                        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                                        <span>
                                            <span className="block text-sm font-medium">{opt.label}</span>
                                            <span className="block text-xs text-gray-400 dark:text-gray-500">{opt.desc}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="flex-1" />

                {/* Send button */}
                <Tooltip text="Send message (Enter)">
                    <button
                        onClick={handleSend}
                        aria-label="Send message"
                        disabled={!text.trim() || sending}
                        className={[
                            "flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150",
                            "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                            text.trim() && !sending
                                ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 active:scale-95"
                                : "bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed",
                        ].join(" ")}
                    >
                        <ArrowUp className="w-4 h-4" />
                    </button>
                </Tooltip>
            </div>
        </div>
    );
}

/* ── Tooltip ─────────────────────────────────────────────────────── */
function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
    return (
        <div className="group relative inline-flex">
            {children}
            <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2
                           whitespace-nowrap rounded-lg bg-gray-900 dark:bg-gray-700
                           px-2.5 py-1.5 text-xs text-white shadow-lg
                           opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50"
            >
                {text}
            </span>
        </div>
    );
}
