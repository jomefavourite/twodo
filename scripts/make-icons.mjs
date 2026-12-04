// Draws TwoDo's app icons from one SVG: two overlapping circles (the two of you), one ticked, on
// coral. Run with `node scripts/make-icons.mjs` after changing the design; it writes the install
// icons into public/icons, and the favicon and home-screen icon into src/app (icon.svg, apple-icon.png).
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const INK = "#1B1A2E";
const CORAL = "#FF6A3D";
const SUN = "#FFC233";
const CREAM = "#FFFDF7";

/** The mark on a 512 square. `rounded` cuts the corners (for desktops); phones crop their own shape. */
const svg = ({ rounded }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${rounded ? `<rect width="512" height="512" rx="116" fill="${CORAL}"/>` : `<rect width="512" height="512" fill="${CORAL}"/>`}
  <g stroke="${INK}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="198" cy="256" r="112" fill="${SUN}"/>
    <circle cx="314" cy="256" r="112" fill="${CREAM}"/>
    <path d="M266 258l34 34 62-70" fill="none" stroke-width="26"/>
  </g>
</svg>`;

const png = (rounded, size, file) => sharp(Buffer.from(svg({ rounded }))).resize(size, size).png().toFile(`public/icons/${file}`);

await Promise.all([
  png(true, 192, "icon-192.png"),
  png(true, 512, "icon-512.png"),
  // Full-bleed, with the mark inside the middle 80% that Android and iOS keep when they crop.
  png(false, 512, "icon-maskable-512.png"),
]);
// iPhones and iPads round the corners themselves; Next links src/app/apple-icon.png for them.
await sharp(Buffer.from(svg({ rounded: false }))).resize(180, 180).png().toFile("src/app/apple-icon.png");
await writeFile("src/app/icon.svg", svg({ rounded: true }));
console.log("Icons written to public/icons and src/app");
