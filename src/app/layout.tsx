import type { Metadata } from "next";
import { Caveat, DM_Sans, Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
// DM Sans and Caveat draw the landing page and the board.
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600", "700"] });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], weight: ["400", "500", "700"] });

const fontVars = [nunito, fredoka, caveat, dmSans].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "TwoDo — a to-do board for two", template: "%s · TwoDo" },
  description: "A shared weekly to-do board for you and your accountability partner.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fontVars} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
