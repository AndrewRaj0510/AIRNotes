import type { Metadata } from "next";
import { Exo_2 } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const exo2 = Exo_2({
    subsets: ["latin"],
    weight: ["400", "600", "700", "800"],
    variable: "--font-exo2",
    display: "swap",
});

export const metadata: Metadata = {
    title: "AIRNotes - Your AI Powered Study Assistant",
    description:
        "AIRNotes is an AI-powered study assistant that helps you learn faster and smarter.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning className={exo2.variable}>
            <body>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
