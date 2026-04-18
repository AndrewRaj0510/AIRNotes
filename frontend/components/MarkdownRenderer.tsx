"use client";

import React from "react";

interface Props {
    content: string;
    className?: string;
}

export default function MarkdownRenderer({ content, className = "" }: Props) {
    const lines = content.split("\n");
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        // Fenced code block
        if (line.startsWith("```")) {
            const lang = line.slice(3).trim();
            const codeLines: string[] = [];
            i++;
            while (i < lines.length && !lines[i].startsWith("```")) {
                codeLines.push(lines[i]);
                i++;
            }
            elements.push(
                <pre key={i} className="my-3 rounded-xl bg-gray-900 dark:bg-gray-950 text-gray-100 text-xs p-4 overflow-x-auto">
                    {lang && <div className="mb-2 text-gray-400 text-[10px] uppercase tracking-widest">{lang}</div>}
                    <code>{codeLines.join("\n")}</code>
                </pre>
            );
            i++;
            continue;
        }

        // Headings
        const h3 = line.match(/^###\s+(.+)/);
        const h2 = line.match(/^##\s+(.+)/);
        const h1 = line.match(/^#\s+(.+)/);
        if (h1) { elements.push(<h1 key={i} className="text-lg font-bold mt-4 mb-1">{inline(h1[1])}</h1>); i++; continue; }
        if (h2) { elements.push(<h2 key={i} className="text-base font-bold mt-4 mb-1">{inline(h2[1])}</h2>); i++; continue; }
        if (h3) { elements.push(<h3 key={i} className="text-sm font-semibold mt-3 mb-0.5">{inline(h3[1])}</h3>); i++; continue; }

        // Horizontal rule
        if (/^---+$/.test(line.trim())) {
            elements.push(<hr key={i} className="my-3 border-gray-300 dark:border-gray-700" />);
            i++;
            continue;
        }

        // Unordered list — collect consecutive items
        if (/^[-*]\s/.test(line)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*]\s/.test(lines[i])) {
                items.push(lines[i].replace(/^[-*]\s+/, ""));
                i++;
            }
            elements.push(
                <ul key={i} className="my-2 ml-4 space-y-1 list-disc list-outside">
                    {items.map((it, j) => <li key={j} className="text-sm leading-relaxed">{inline(it)}</li>)}
                </ul>
            );
            continue;
        }

        // Ordered list
        if (/^\d+\.\s/.test(line)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
                items.push(lines[i].replace(/^\d+\.\s+/, ""));
                i++;
            }
            elements.push(
                <ol key={i} className="my-2 ml-4 space-y-1 list-decimal list-outside">
                    {items.map((it, j) => <li key={j} className="text-sm leading-relaxed">{inline(it)}</li>)}
                </ol>
            );
            continue;
        }

        // Blank line
        if (line.trim() === "") {
            i++;
            continue;
        }

        // Normal paragraph
        elements.push(
            <p key={i} className="text-sm leading-relaxed my-1">{inline(line)}</p>
        );
        i++;
    }

    return (
        <div className={`prose-sm max-w-none ${className}`}>
            {elements}
        </div>
    );
}

/** Inline formatting: bold, italic, inline code, strikethrough */
function inline(text: string): React.ReactNode {
    // Split on **bold**, *italic*, `code`, ~~strike~~
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~~[^~]+~~)/g);
    return parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**"))
            return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
        if (part.startsWith("*") && part.endsWith("*"))
            return <em key={i}>{part.slice(1, -1)}</em>;
        if (part.startsWith("`") && part.endsWith("`"))
            return <code key={i} className="px-1 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-xs font-mono">{part.slice(1, -1)}</code>;
        if (part.startsWith("~~") && part.endsWith("~~"))
            return <s key={i}>{part.slice(2, -2)}</s>;
        return part;
    });
}
