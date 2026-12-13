import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "../components/shell/Toaster";

export const metadata: Metadata = {
  title: "NetRange · A living network in your browser",
  description: "Learn how a network works, then defend it. A discrete-event network and SOC simulator.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
