import { ImageResponse } from "next/og";

/**
 * The picture shown when a TwoDo link is shared on social media or in a chat: the landing page's
 * promise on graph paper, next to a goal broken down from the year to today.
 */

export const alt = "TwoDo: big goals broken down into this year, this month, this week and today, done with a partner.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1b1a2e";
const CORAL = "#ff6a3d";
const MINT = "#2ec4a6";
const BUTTER = "#fff1cc";
const BLUSH = "#ffe3da";
const PAPER = "#FBFAF6";

/** Fetches just the letters the card uses, as a font file the image renderer can read. */
async function googleFont(family: string, weight: number, text: string) {
  const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!src) throw new Error(`Couldn't load the ${family} font for the share image`);
  return (await fetch(src)).arrayBuffer();
}

const ROWS: { label: string; text: string; done?: boolean }[] = [
  { label: "This year", text: "Read 24 books" },
  { label: "This month", text: "Finish 2 books" },
  { label: "This week", text: "Read 100 pages", done: true },
  { label: "Today", text: "Read 20 pages", done: true },
];

const LOGO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="116" fill="#FF6A3D"/><g stroke="#1B1A2E" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"><circle cx="198" cy="256" r="112" fill="#FFC233"/><circle cx="314" cy="256" r="112" fill="#FFFDF7"/><path d="M266 258l34 34 62-70" fill="none" stroke-width="26"/></g></svg>',
)}`;
const SUB = "Plan the year, the month, the week and today, with a partner who keeps you to it.";
const SITE = "twodo.favouritejome.com";

export default async function Image() {
  const sansText = ["TwoDo", "Big goals, broken down until they’re", SUB, SITE, "You and Your Partner", "Both on track", ...ROWS.flatMap((r) => [r.label, r.text])].join("");
  const [sansBold, sansRegular, hand] = await Promise.all([
    googleFont("DM+Sans", 700, sansText),
    googleFont("DM+Sans", 400, sansText),
    googleFont("Caveat", 700, "easy."),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: "56px 64px",
          gap: 56,
          backgroundColor: PAPER,
          backgroundImage: "linear-gradient(#E7EDF7 1px, transparent 1px), linear-gradient(90deg, #E7EDF7 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          fontFamily: "DM Sans",
          color: INK,
        }}
      >
        {/* The promise */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Logo />
            <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: -1 }}>TwoDo</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 58, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2.5 }}>
              <div style={{ display: "flex" }}>Big goals, broken down</div>
              <div style={{ display: "flex", alignItems: "baseline" }}>
                until they’re
                <span style={{ fontFamily: "Caveat", fontSize: 76, color: CORAL, letterSpacing: 0, marginLeft: 16 }}>easy.</span>
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 400, lineHeight: 1.4, opacity: 0.8, maxWidth: 560 }}>{SUB}</div>
          </div>

          <div style={{ fontSize: 22, fontWeight: 700, opacity: 0.6 }}>{SITE}</div>
        </div>

        {/* A goal, broken down */}
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 400,
              padding: 26,
              gap: 12,
              background: "white",
              border: `3px solid ${INK}`,
              borderRadius: 22,
              boxShadow: `8px 8px 0 ${INK}`,
            }}
          >
            {ROWS.map((r, i) => (
              <div
                key={r.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "12px 16px",
                  marginLeft: i * 14,
                  borderRadius: 14,
                  border: `2px solid ${INK}`,
                  background: r.done ? "#e4fbf5" : i === 0 ? BUTTER : "white",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: 28,
                    height: 28,
                    flexShrink: 0,
                    borderRadius: 8,
                    border: `2px solid ${INK}`,
                    background: r.done ? MINT : "white",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {r.done && <Tick />}
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontSize: 15, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, opacity: 0.55 }}>{r.label}</div>
                  <div style={{ fontSize: 23, fontWeight: 700, textDecoration: r.done ? "line-through" : "none" }}>{r.text}</div>
                </div>
              </div>
            ))}

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 6 }}>
              <div style={{ display: "flex" }}>
                <Avatar letter="Y" bg={BUTTER} />
                <div style={{ display: "flex", marginLeft: -10 }}>
                  <Avatar letter="P" bg={BLUSH} />
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 19, fontWeight: 700 }}>You and Your Partner</div>
                <div style={{ fontSize: 16, fontWeight: 400, opacity: 0.65 }}>Both on track</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "DM Sans", data: sansBold, weight: 700, style: "normal" },
        { name: "DM Sans", data: sansRegular, weight: 400, style: "normal" },
        { name: "Caveat", data: hand, weight: 700, style: "normal" },
      ],
    },
  );
}

/** The app icon (src/app/icon.svg). */
function Logo() {
  return <img src={LOGO} width={48} height={48} alt="" />;
}

function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Avatar({ letter, bg }: { letter: string; bg: string }) {
  return (
    <div
      style={{
        display: "flex",
        width: 40,
        height: 40,
        borderRadius: 999,
        border: `2px solid ${INK}`,
        background: bg,
        alignItems: "center",
        justifyContent: "center",
        fontSize: 19,
        fontWeight: 700,
      }}
    >
      {letter}
    </div>
  );
}
