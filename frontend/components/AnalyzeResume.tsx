"use client";

import { useState, useRef, useEffect } from "react";
import { Briefcase, Plus, X, ArrowUp, FileText, Loader2 } from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";

const API = "http://localhost:8000";

interface AnalysisMessage {
    role: "user" | "assistant";
    content: string;
}

interface Props {
    activeChatId:    string | null;
    setActiveChatId: (id: string | null) => void;
    onSidebarRefresh: () => void;
}

export default function AnalyzeResume({ activeChatId, setActiveChatId, onSidebarRefresh }: Props) {
    const [file,          setFile]          = useState<File | null>(null);
    const [question,      setQuestion]      = useState("");
    const [messages,      setMessages]      = useState<AnalysisMessage[]>([]);
    const [streaming,     setStreaming]     = useState(false);
    const [loadingChat,   setLoadingChat]   = useState(false);
    const fileInputRef    = useRef<HTMLInputElement>(null);
    const bottomRef       = useRef<HTMLDivElement>(null);
    const abortRef        = useRef<AbortController | null>(null);

    const hasConversation = !!activeChatId;

    const scrollBottom = () =>
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);

    /* Load history when a conversation id is provided externally (sidebar click) */
    useEffect(() => {
        if (!activeChatId) { setMessages([]); setFile(null); return; }
        let cancelled = false;
        const load = async () => {
            setLoadingChat(true);
            try {
                const res = await fetch(`${API}/api/conversations/${activeChatId}`);
                if (res.ok) {
                    const data = await res.json();
                    if (!cancelled) {
                        setMessages(
                            (data.messages ?? []).map((m: { role: string; content: string }) => ({
                                role: m.role as "user" | "assistant",
                                content: m.content,
                            }))
                        );
                        setFile(null); // file is already associated server-side
                    }
                }
            } catch { /* backend offline */ }
            finally {
                if (!cancelled) setLoadingChat(false);
            }
        };
        load();
        return () => { cancelled = true; };
    }, [activeChatId]);

    const handleFile = (f: File) => setFile(f);

    const removeFile = () => {
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    /* Stream helper — reads SSE body, appends chunks into the last assistant message */
    const streamInto = async (res: Response, onCid?: (cid: string) => void) => {
        if (!res.ok || !res.body) {
            const errText = await res.text().catch(() => "Unknown error");
            setMessages(prev => [...prev, { role: "assistant", content: `⚠️ Error: ${errText}` }]);
            return;
        }
        // placeholder assistant bubble that will be filled in
        setMessages(prev => [...prev, { role: "assistant", content: "" }]);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
                if (!line.startsWith("data: ")) continue;
                const chunk = line.slice(6);
                if (chunk === "[DONE]") break;
                if (chunk.startsWith("[CID]")) {
                    onCid?.(chunk.slice(5));
                    continue;
                }
                const text = chunk.replace(/\\n/g, "\n");
                setMessages(prev => {
                    const updated = [...prev];
                    updated[updated.length - 1] = {
                        role: "assistant",
                        content: updated[updated.length - 1].content + text,
                    };
                    return updated;
                });
            }
            scrollBottom();
        }
    };

    /* Send — handles both initial upload (no activeChatId) and follow-up messages */
    const handleSend = async () => {
        if (streaming) return;

        // First-time: must have a file
        if (!hasConversation && !file) return;

        // Follow-up: must have text
        if (hasConversation && !question.trim()) return;

        const userText = hasConversation
            ? question.trim()
            : (question.trim() || "Please give me a full analysis of my resume.");

        setMessages(prev => [...prev, { role: "user", content: userText }]);
        setQuestion("");
        setStreaming(true);
        scrollBottom();

        abortRef.current = new AbortController();

        try {
            let res: Response;
            if (!hasConversation) {
                const form = new FormData();
                form.append("file", file!);
                if (question.trim()) form.append("question", question.trim());
                res = await fetch(`${API}/api/resume/analyze`, {
                    method: "POST",
                    body: form,
                    signal: abortRef.current.signal,
                });
                await streamInto(res, (cid) => {
                    setActiveChatId(cid);
                    onSidebarRefresh();
                });
                // clear the staged file — the backend has saved it
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
            } else {
                res = await fetch(`${API}/api/resume/${activeChatId}/messages`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ content: userText }),
                    signal: abortRef.current.signal,
                });
                await streamInto(res);
            }
            onSidebarRefresh();
        } catch (err: unknown) {
            if (err instanceof Error && err.name === "AbortError") return;
            setMessages(prev => [...prev, {
                role: "assistant",
                content: "⚠️ Could not reach the backend. Is it running on port 8000?",
            }]);
        } finally {
            setStreaming(false);
            scrollBottom();
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const hasMessages = messages.length > 0;

    /* Button enabled state */
    const canSend = streaming
        ? false
        : hasConversation
            ? !!question.trim()
            : !!file;

    /* Placeholder reflects what's expected next */
    const placeholder = streaming
        ? "Analyzing…"
        : hasConversation
            ? "Ask a follow-up question about your resume"
            : file
                ? "Ask something about your resume, or leave blank for a full analysis"
                : "Upload a resume to get started";

    return (
        <div className="flex flex-col h-full overflow-hidden">

            {/* ── Header ─────────────────────────────────────────────── */}
            <div className="shrink-0 px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-700/60">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 flex items-center justify-center">
                        <Briefcase className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
                    </div>
                    <div>
                        <h1 className="text-base font-semibold text-gray-900 dark:text-white">Resume Analyzer</h1>
                    </div>
                </div>
            </div>

            {/* ── Message area ───────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto px-4 py-6">
                {loadingChat && (
                    <div className="flex items-center justify-center h-full text-sm text-gray-400">
                        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading…
                    </div>
                )}

                {!loadingChat && !hasMessages && (
                    <div className="flex flex-col items-center justify-center h-full gap-3 text-center select-none">
                        <FileText className="w-10 h-10 text-gray-300 dark:text-gray-700" />
                        <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs">
                            Upload your resume below
                        </p>
                    </div>
                )}

                {!loadingChat && hasMessages && (
                    <div className="max-w-3xl mx-auto space-y-5">
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                                {msg.role === "user" ? (
                                    <div className="max-w-[75%] rounded-2xl rounded-br-sm px-4 py-3 bg-indigo-600 text-white text-sm leading-relaxed whitespace-pre-wrap">
                                        {msg.content}
                                    </div>
                                ) : (
                                    <div className="max-w-[85%] rounded-2xl rounded-bl-sm px-5 py-4 bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100">
                                        {msg.content
                                            ? <MarkdownRenderer content={msg.content} />
                                            : <span className="flex items-center gap-2 text-sm text-gray-400">
                                                <Loader2 className="w-4 h-4 animate-spin" /> Analyzing…
                                              </span>
                                        }
                                    </div>
                                )}
                            </div>
                        ))}
                        <div ref={bottomRef} />
                    </div>
                )}
            </div>

            {/* ── Input panel ────────────────────────────────────────── */}
            <div className="shrink-0 px-4 pb-5 pt-2">
                <div className="max-w-3xl mx-auto">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.doc,.txt,.md"
                        className="sr-only"
                        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
                    />

                    <div className="relative w-full rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg shadow-black/5 dark:shadow-black/30">

                        {/* Attached file chip — only meaningful before first reply */}
                        {file && !hasConversation && (
                            <div className="flex items-center gap-2 mx-3 mt-3 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                                <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                <span className="flex-1 truncate text-xs text-indigo-700 dark:text-indigo-300 font-medium">
                                    {file.name}
                                </span>
                                <span className="text-[10px] text-indigo-400 shrink-0">
                                    {(file.size / 1024).toFixed(0)} KB
                                </span>
                                <button
                                    onClick={removeFile}
                                    aria-label="Remove file"
                                    className="p-0.5 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-400 hover:text-indigo-600 transition-colors"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        )}

                        <textarea
                            value={question}
                            onChange={e => setQuestion(e.target.value)}
                            onKeyDown={handleKeyDown}
                            rows={1}
                            disabled={streaming}
                            placeholder={placeholder}
                            className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-sm text-gray-800 dark:text-gray-100
                                       placeholder:text-gray-400 dark:placeholder:text-gray-500
                                       focus:outline-none leading-relaxed min-h-[48px] max-h-[160px]
                                       disabled:opacity-60"
                            style={{ height: "auto" }}
                            onInput={e => {
                                const el = e.currentTarget;
                                el.style.height = "auto";
                                el.style.height = Math.min(el.scrollHeight, 160) + "px";
                            }}
                        />

                        <div className="flex items-center gap-2 px-3 pb-3 pt-1">
                            {/* Upload button — hidden once a conversation exists */}
                            {!hasConversation && (
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    aria-label="Upload resume"
                                    className="flex items-center justify-center w-8 h-8 rounded-lg
                                               text-gray-500 dark:text-gray-400
                                               hover:bg-gray-100 dark:hover:bg-gray-800
                                               hover:text-indigo-600 dark:hover:text-indigo-400
                                               transition-colors duration-150"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            )}

                            <div className="flex-1" />

                            <button
                                onClick={handleSend}
                                disabled={!canSend}
                                aria-label="Send"
                                className={[
                                    "flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150",
                                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                                    canSend
                                        ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 active:scale-95"
                                        : "bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed",
                                ].join(" ")}
                            >
                                {streaming
                                    ? <Loader2 className="w-4 h-4 animate-spin" />
                                    : <ArrowUp className="w-4 h-4" />
                                }
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
