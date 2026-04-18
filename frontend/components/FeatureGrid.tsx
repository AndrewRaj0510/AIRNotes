import RotatingText from "./RotatingText";

const ROTATING_WORDS = [
    "study smarter",
    "analyze documents",
    "master skills",
    "ace every exam",
    "stay organised",
];

export default function FeatureGrid() {
    const cards = [
        { id: "feature-1" },
        { id: "feature-2" },
        { id: "feature-3" },
    ];

    return (
        <section id="features" className="py-24 px-6">
            <div className="max-w-7xl mx-auto">
                {/* Section header */}
                <div className="text-center mb-16">
                    <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white tracking-tight flex flex-wrap items-center justify-center gap-x-2">
                        Everything you need to{" "}
                        <RotatingText
                            texts={ROTATING_WORDS}
                            mainClassName="px-2 sm:px-2 md:px-3 bg-black dark:bg-white text-white dark:text-black overflow-hidden py-0.5 sm:py-1 md:py-2 justify-center rounded-lg"
                            staggerFrom={"last"}
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "-120%" }}
                            staggerDuration={0.025}
                            splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
                            transition={{ type: "spring", damping: 30, stiffness: 400 }}
                            rotationInterval={2000}
                        />
                    </h2>
                    <p className="mt-4 text-gray-500 dark:text-gray-400 max-w-lg mx-auto text-lg">
                        Powerful features designed to accelerate your understanding and
                        retention.
                    </p>
                </div>

                {/* Feature cards grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {cards.map(({ id }) => (
                        <div
                            key={id}
                            id={id}
                            className="group relative rounded-2xl border border-gray-200 dark:border-gray-700/80 bg-white dark:bg-gray-900/60 p-8 h-72 flex flex-col items-start shadow-sm hover:shadow-lg hover:shadow-indigo-500/10 dark:hover:shadow-indigo-500/5 transition-all duration-300 cursor-pointer overflow-hidden"
                        >
                            {/* Subtle gradient hover overlay */}
                            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500/5 via-purple-500/0 to-pink-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                            {/* Top accent bar */}
                            <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                            {/* Empty — fill this content */}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
