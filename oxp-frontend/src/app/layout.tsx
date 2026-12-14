import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Malayalam, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const display = Plus_Jakarta_Sans({ variable: "--font-display-face", subsets: ["latin"], weight: ["600", "700", "800"] });
const body = Noto_Sans({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const malayalam = Noto_Sans_Malayalam({ variable: "--font-malayalam", subsets: ["malayalam"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "OXP · Kerala experiences", template: "%s · OXP" },
  description: "Book shikaras, kayaks, e-bike tours and houseboat day cruises in Alappuzha and Kochi.",
  applicationName: "OXP",
};

export const viewport: Viewport = { themeColor: "#3D0066", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${malayalam.variable} antialiased`}>
      <body className="min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
