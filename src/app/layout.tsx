import type { Metadata, Viewport } from "next";
import { Caveat, DM_Sans, Fredoka, Nunito } from "next/font/google";
import "./globals.css";
import { ServiceWorker } from "./ServiceWorker";
import { BootScript } from "./BootScript";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
// DM Sans and Caveat draw the landing page and the board.
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600", "700"] });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], weight: ["400", "500", "700"] });

const fontVars = [nunito, fredoka, caveat, dmSans].map((f) => f.variable).join(" ");

const title = "TwoDo — Big goals, done together";
const description =
  "Break a big goal down into this year, this month, this week and today, then tick it off with a partner who keeps you to it.";

export const metadata: Metadata = {
  // Links shared on social media and in chats resolve their preview image against this.
  metadataBase: new URL("https://twodo.favouritejome.com"),
  title: { default: title, template: "%s · TwoDo" },
  description,
  applicationName: "TwoDo",
  openGraph: { type: "website", siteName: "TwoDo", title, description, url: "/", locale: "en_GB" },
  twitter: { card: "summary_large_image", title, description },
  // Installed on an iPhone or iPad's home screen, it opens full screen with its own icon and name.
  appleWebApp: { capable: true, title: "TwoDo", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#FBFAF6",
  // Room for the notch and home bar when it runs full screen.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script marks <html> with the sky and sign-in before the first paint (see boot.ts).
    <html lang="en" className={`${fontVars} antialiased`} suppressHydrationWarning>
      <head>
        <BootScript />
      </head>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
