import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/app/providers/SessionProvider";
import { GlobalImagePolyfill } from "@/app/components/GlobalImagePolyfill";

export const metadata: Metadata = {
  title: "デジタル採点システム",
  description: "高速で高品質なデジタル採点システム",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="dark">
      <body className="dark">
        <SessionProvider>
          <GlobalImagePolyfill />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}

