import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "@/components/ui/sonner";
import { ClientErrorReporter } from "@/components/ClientErrorReporter";
import "./globals.css";

export const metadata: Metadata = {
  title: "CustomStudy",
  description: "AI-powered adaptive study tool — flashcards, quizzes, and tests from any content.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} dark`}
      style={{ colorScheme: "dark" }}
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ClientErrorReporter />
        {children}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
