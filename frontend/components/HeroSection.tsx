"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";

// Loaded client-side only — WebGL requires browser APIs
const OrbBackground = dynamic(() => import("./OrbBackground"), { ssr: false });

export default function HeroSection() {
    return (
        <section
            id="hero"
            className="relative min-h-[90vh] flex flex-col items-center justify-center px-6 py-28 text-center"
        >
            {/* Full-bleed animated orb — sits at z-0 behind all content */}
            <OrbBackground />

            {/* Content wrapper — z-10 keeps everything above the orb */}
            <div className="relative z-10 flex flex-col items-center gap-8 max-w-4xl mx-auto">

                {/* Badge */}
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                    Powered by Qwen AI
                </div>

                {/* Headline */}
                <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.08]">
                    <span className="gradient-text">Your AI Powered</span>
                    <br />
                    <span className="text-gray-900 dark:text-white">Intelligent Document Processor</span>
                </h1>

                {/* Sub-headline */}
                <p className="text-lg sm:text-xl text-gray-500 dark:text-gray-400 max-w-xl leading-relaxed">
                    Supercharge your learning with intelligent explanations,
                    instant summaries, and personalized study plans.
                </p>

                {/* CTA */}
                <Link
                    href="/try"
                    className="group inline-flex items-center gap-2 px-9 py-4 rounded-full font-semibold text-white text-base bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <span style={{ fontFamily: "'Magneto', 'Exo 2', cursive" }}>Try AIRNotes</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
                </Link>

                {/* Scroll hint — in-flow, centered naturally under the button */}
                <div className="mt-4 flex flex-col items-center gap-1 text-xs text-gray-400 dark:text-gray-500 animate-bounce select-none">
                    <span>Scroll</span>
                    <ChevronDown className="w-4 h-4" />
                </div>
            </div>
        </section>
    );
}
