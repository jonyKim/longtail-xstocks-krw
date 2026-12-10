import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SITE_URL } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bamjang · US stocks after the bell, in won",
  description:
    "For Korean investors in US stocks: when Wall Street's regular session is closed, see tokenized US stocks on Solana in KRW, how far they moved since the close, and where your won buys the most.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
