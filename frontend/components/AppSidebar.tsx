"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    Menu,
    X,
    Plus,
    BookOpen,
    FileText,
    Briefcase,
    Settings,
    HelpCircle,
    Home,
    MessageSquare,
    Trash2,
} from "lucide-react";

/* ── Types ──────────────────────────────────────────────────────────────── */
export type SidebarView = "new-chat" | "create-notebook" | "analyze-documents" | "analyze-resume";

export interface SavedChat {
    id: string;
    title: string;
    updated_at: string;
}

interface SidebarItem {
    id: SidebarView;
    icon: React.FC<{ className?: string }>;
    label: string;
    tooltip: string;
}

const topItems: SidebarItem[] = [
    { id: "new-chat",           icon: Plus,      label: "New Chat",          tooltip: "Start a new chat" },
    { id: "create-notebook",    icon: BookOpen,  label: "Create Notebook",   tooltip: "Create a new notebook" },
    { id: "analyze-documents",  icon: FileText,  label: "Analyze Documents", tooltip: "Analyze your documents" },
    { id: "analyze-resume",     icon: Briefcase, label: "Analyze Resume",    tooltip: "Analyze your resume" },
];

const bottomItems = [
    { icon: Settings,   label: "Settings", tooltip: "Settings" },
    { icon: HelpCircle, label: "Help",     tooltip: "Help & Support" },
];

/* ── Props ───────────────────────────────────────────────────────────────── */
interface AppSidebarProps {
    mobileOpen:     boolean;
    onMobileClose:  () => void;
    activeView:     SidebarView;
    onViewChange:   (view: SidebarView) => void;
    activeChatId?:  string | null;
    onChatSelect?:  (id: string) => void;
    refreshKey?:    number;           // bump to trigger a refetch of chats
}

/* ── Root component ──────────────────────────────────────────────────────── */
export default function AppSidebar({
    mobileOpen,
    onMobileClose,
    activeView,
    onViewChange,
    activeChatId,
    onChatSelect,
    refreshKey = 0,
}: AppSidebarProps) {
    const [expanded, setExpanded] = useState(false);
    const [chats,    setChats]    = useState<SavedChat[]>([]);
    const router = useRouter();

    /* Prevent body scroll when mobile drawer is open */
    useEffect(() => {
        document.body.style.overflow = mobileOpen ? "hidden" : "";
        return () => { document.body.style.overflow = ""; };
    }, [mobileOpen]);

    /* Decide which category of conversations to show based on the active view */
    const chatCategory: "chat" | "resume" | null =
        activeView === "analyze-resume" ? "resume"
        : activeView === "new-chat"     ? "chat"
        : null;

    /* Fetch saved conversations from backend */
    const fetchChats = useCallback(async () => {
        if (!chatCategory) { setChats([]); return; }
        try {
            const res = await fetch(`http://localhost:8000/api/conversations?category=${chatCategory}`);
            if (res.ok) setChats(await res.json());
        } catch { /* backend offline — silently skip */ }
    }, [chatCategory]);

    useEffect(() => { fetchChats(); }, [fetchChats, refreshKey]);

    const deleteChat = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await fetch(`http://localhost:8000/api/conversations/${id}`, { method: "DELETE" });
            setChats(prev => prev.filter(c => c.id !== id));
        } catch { /* ignore */ }
    };

    const sharedProps = {
        expanded, onToggle: () => setExpanded(v => !v),
        activeView, onViewChange,
        chats, activeChatId, onChatSelect, deleteChat,
        chatCategory,
        onHome: () => router.push("/"),
    };

    return (
        <>
            {/* Mobile backdrop */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
                    onClick={onMobileClose}
                    aria-hidden="true"
                />
            )}

            {/* Desktop sidebar */}
            <aside className={[
                "hidden md:flex flex-col h-full shrink-0 overflow-hidden",
                "border-r border-gray-200 dark:border-gray-700/60",
                "bg-gray-50 dark:bg-gray-900",
                "transition-[width] duration-300 ease-in-out",
                expanded ? "w-64" : "w-[68px]",
            ].join(" ")}>
                <SidebarContent {...sharedProps} isMobile={false} onClose={onMobileClose} />
            </aside>

            {/* Mobile drawer */}
            <aside className={[
                "fixed inset-y-0 left-0 z-50 flex flex-col w-64 md:hidden",
                "border-r border-gray-200 dark:border-gray-700/60",
                "bg-gray-50 dark:bg-gray-900",
                "transition-transform duration-300 ease-in-out",
                mobileOpen ? "translate-x-0" : "-translate-x-full",
            ].join(" ")}>
                <SidebarContent
                    {...sharedProps}
                    expanded={true}
                    onToggle={onMobileClose}
                    isMobile={true}
                    onClose={onMobileClose}
                    onHome={() => { onMobileClose(); router.push("/"); }}
                />
            </aside>
        </>
    );
}

/* ── Inner content ───────────────────────────────────────────────────────── */
function SidebarContent({
    expanded, onToggle, onClose, isMobile,
    activeView, onViewChange,
    chats, activeChatId, onChatSelect, deleteChat,
    chatCategory,
    onHome,
}: {
    expanded:     boolean;
    onToggle:     () => void;
    onClose:      () => void;
    isMobile:     boolean;
    activeView:   SidebarView;
    onViewChange: (view: SidebarView) => void;
    chats:        SavedChat[];
    activeChatId?:string | null;
    onChatSelect?:(id: string) => void;
    deleteChat:   (id: string, e: React.MouseEvent) => void;
    chatCategory: "chat" | "resume" | null;
    onHome:       () => void;
}) {
    const listTitle = chatCategory === "resume" ? "Your Resume Chats" : "Your Chats";
    const emptyHint = chatCategory === "resume"
        ? "No resume chats yet — upload one to start!"
        : "No chats yet — start one above!";
    return (
        <div className="flex flex-col h-full py-3 px-2 gap-1 overflow-hidden">

            {/* ── Logo ─────────────────────────────────────────────── */}
            <div className={[
                "flex items-center mb-2 px-1 gap-2.5 shrink-0",
                expanded ? "justify-start" : "justify-center",
            ].join(" ")}>
                <AirnotesLogo />
                {expanded && (
                    <span
                        className={[
                            "text-[15px] font-bold tracking-[0.18em] uppercase leading-none",
                            "text-gray-900 dark:text-white select-none",
                            "transition-all duration-300",
                        ].join(" ")}
                        style={{ fontFamily: "var(--font-exo2, 'Magneto', 'Exo 2', cursive)" }}
                    >
                        AIRNOTES
                    </span>
                )}
            </div>

            {/* ── Menu toggle ──────────────────────────────────────── */}
            <SidebarButton
                icon={isMobile ? X : Menu}
                label="Menu"
                tooltip={isMobile ? "Close menu" : expanded ? "Collapse sidebar" : "Expand sidebar"}
                expanded={expanded}
                onClick={onToggle}
                active={false}
                highlight={false}
            />

            {/* ── Home ─────────────────────────────────────────────── */}
            <SidebarButton
                icon={Home}
                label="Home"
                tooltip="Back to homepage"
                expanded={expanded}
                onClick={onHome}
                active={false}
                highlight={false}
            />

            {/* Divider */}
            <div className="my-1 h-px bg-gray-200 dark:bg-gray-700/60 shrink-0" />

            {/* ── Nav items ────────────────────────────────────────── */}
            <nav className="flex flex-col gap-1">
                {topItems.map(item => (
                    <SidebarButton
                        key={item.id}
                        icon={item.icon}
                        label={item.label}
                        tooltip={item.tooltip}
                        expanded={expanded}
                        onClick={() => onViewChange(item.id)}
                        active={activeView === item.id && !activeChatId}
                        highlight={item.id === "new-chat"}
                    />
                ))}
            </nav>

            {/* ── Chat list — only shown for chat or resume views ──── */}
            {expanded && chatCategory && chats.length > 0 && (
                <div className="mt-3 flex flex-col gap-0.5 overflow-hidden flex-1 min-h-0">
                    <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 shrink-0">
                        {listTitle}
                    </p>
                    <div className="flex flex-col gap-0.5 overflow-y-auto flex-1 pr-0.5">
                        {chats.map(chat => (
                            <button
                                key={chat.id}
                                onClick={() => onChatSelect?.(chat.id)}
                                className={[
                                    "group flex items-center gap-2 w-full rounded-xl px-3 py-2 text-left",
                                    "text-sm transition-colors duration-150 focus:outline-none",
                                    activeChatId === chat.id
                                        ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400"
                                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400",
                                ].join(" ")}
                            >
                                <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
                                <span className="flex-1 truncate text-xs font-medium">
                                    {chat.title}
                                </span>
                                <span
                                    onClick={(e) => deleteChat(chat.id, e)}
                                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-red-500 transition-opacity shrink-0"
                                    role="button"
                                    aria-label="Delete chat"
                                >
                                    <Trash2 className="w-3 h-3" />
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {expanded && chatCategory && chats.length === 0 && (
                <div className="mt-3 px-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2">
                        {listTitle}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-600">{emptyHint}</p>
                </div>
            )}

            <div className="flex-1" />

            {/* ── Bottom section ────────────────────────────────────── */}
            <div className="flex flex-col gap-1 border-t border-gray-200 dark:border-gray-700/60 pt-3 shrink-0">
                {bottomItems.map(item => (
                    <SidebarButton
                        key={item.label}
                        icon={item.icon}
                        label={item.label}
                        tooltip={item.tooltip}
                        expanded={expanded}
                        active={false}
                        highlight={false}
                    />
                ))}
            </div>
        </div>
    );
}

/* ── AN Logo SVG ─────────────────────────────────────────────────────────── */
function AirnotesLogo() {
    return (
        <div className="shrink-0 w-8 h-8 flex items-center justify-center">
            <svg
                viewBox="0 0 100 100"
                width="32"
                height="32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="AIRNotes logo"
            >
                {/* Outer rectangle (border) */}
                <rect
                    x="6" y="6" width="88" height="88" rx="4"
                    strokeWidth="6"
                    className="stroke-gray-900 dark:stroke-white"
                    fill="none"
                />
                {/* A — left peak letterform */}
                <path
                    d="M14 78 L36 22 L48 50 L36 50"
                    strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
                    className="stroke-gray-900 dark:stroke-white"
                    fill="none"
                />
                {/* N — right letterform */}
                <path
                    d="M50 78 L50 22 L86 78 L86 22"
                    strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
                    className="stroke-gray-900 dark:stroke-white"
                    fill="none"
                />
            </svg>
        </div>
    );
}

/* ── Sidebar button ──────────────────────────────────────────────────────── */
function SidebarButton({
    icon: Icon, label, tooltip, expanded, onClick, active, highlight,
}: {
    icon:       React.FC<{ className?: string }>;
    label:      string;
    tooltip:    string;
    expanded:   boolean;
    onClick?:   () => void;
    active?:    boolean;
    highlight?: boolean;
}) {
    return (
        <button
            title={tooltip}
            aria-label={tooltip}
            onClick={onClick}
            className={[
                "group relative flex items-center gap-3 w-full rounded-xl px-3 py-2.5",
                "text-sm font-medium transition-colors duration-150",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                highlight
                    ? active
                        ? "bg-indigo-700 text-white shadow-md shadow-indigo-500/20"
                        : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20"
                    : active
                        ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400",
            ].join(" ")}
        >
            <Icon className="w-5 h-5 shrink-0" />

            <span className={[
                "whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out",
                expanded ? "opacity-100 max-w-[160px]" : "opacity-0 max-w-0",
            ].join(" ")}>
                {label}
            </span>

            {/* Collapsed tooltip */}
            {!expanded && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2
                               whitespace-nowrap rounded-lg bg-gray-900 dark:bg-gray-700
                               px-2.5 py-1.5 text-xs text-white shadow-lg
                               opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50"
                >
                    {tooltip}
                </span>
            )}
        </button>
    );
}
