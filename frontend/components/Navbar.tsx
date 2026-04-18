"use client";

import { useTheme } from "next-themes";
import { User, Sun, Moon, Monitor, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type ThemeOption = "dark" | "light" | "system";

const themeOptions: { value: ThemeOption; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "light", label: "Light", Icon: Sun },
    { value: "system", label: "System", Icon: Monitor },
];

export default function Navbar() {
    const { theme, setTheme, resolvedTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => setMounted(true), []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    // Always render an icon (Sun as SSR placeholder) so the button is never empty
    const ActiveIcon = mounted
        ? (resolvedTheme === "dark" ? Moon : Sun)
        : Sun;

    return (
        /**
         * KEY FIX: backdrop-filter creates a new stacking context, which traps
         * absolutely-positioned children (the dropdown) inside the nav's paint layer.
         * Solution: use a ::before-style absolutely-positioned background div for the
         * blur/glass effect instead of putting it on the nav element itself.
         * The nav element has NO filter/transform/will-change so it stays stacking-context-free.
         */
        <nav className="sticky top-0 z-50 w-full border-b border-gray-200/50 dark:border-gray-700/50 shadow-sm">
            {/* Glass blur layer — positioned absolute so it doesn't create a stacking context on <nav> */}
            <div
                aria-hidden="true"
                className="absolute inset-0 bg-white/70 dark:bg-gray-950/70"
                style={{ backdropFilter: "blur(16px) saturate(180%)", WebkitBackdropFilter: "blur(16px) saturate(180%)" }}
            />

            {/* Actual navbar content — sits above the blur layer */}
            <div className="relative z-10 mx-auto px-6 h-16 flex items-center justify-between">

                {/* Left — Logo */}
                <div className="flex items-center gap-2.5 select-none">
                    {/* AN logo SVG */}
                    <div className="shrink-0 w-8 h-8 flex items-center justify-center">
                        <svg viewBox="0 0 100 100" width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="AIRNotes logo">
                            <rect x="6" y="6" width="88" height="88" rx="4" strokeWidth="6" className="stroke-gray-900 dark:stroke-white" fill="none" />
                            <path d="M14 78 L36 22 L48 50 L36 50" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="stroke-gray-900 dark:stroke-white" fill="none" />
                            <path d="M50 78 L50 22 L86 78 L86 22" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="stroke-gray-900 dark:stroke-white" fill="none" />
                        </svg>
                    </div>
                    <span
                        className="text-xl font-bold tracking-wide text-gray-900 dark:text-white"
                        style={{ fontFamily: "'Magneto', 'Exo 2', cursive" }}
                    >
                        AIRNotes
                    </span>
                </div>

                {/* Right — Controls */}
                <div className="flex items-center gap-3">

                    {/* Theme dropdown */}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            id="theme-toggle"
                            onClick={() => setOpen((v) => !v)}
                            aria-label="Toggle theme"
                            aria-expanded={open}
                            className="flex items-center gap-1.5 p-2 pr-2.5 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                            <ActiveIcon className="w-5 h-5" />
                            <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                            />
                        </button>

                        {/* Dropdown panel — renders outside the blur layer's stacking context */}
                        {open && (
                            <div
                                role="menu"
                                className="absolute right-0 top-full mt-2 w-36 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl shadow-black/10 dark:shadow-black/40 overflow-hidden py-1"
                                style={{ zIndex: 9999 }}
                            >
                                {themeOptions.map(({ value, label, Icon }) => {
                                    const isActive = theme === value;
                                    return (
                                        <button
                                            key={value}
                                            role="menuitem"
                                            onClick={() => { setTheme(value); setOpen(false); }}
                                            className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${isActive
                                                ? "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"
                                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                                                }`}
                                        >
                                            <Icon className="w-4 h-4" />
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Profile icon */}
                    <button
                        aria-label="Profile"
                        className="flex items-center gap-2 p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                        <User className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </nav>
    );
}
