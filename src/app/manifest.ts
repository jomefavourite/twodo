import type { MetadataRoute } from "next";

/** Lets TwoDo be installed to a phone's home screen or a computer's dock, opening like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TwoDo — a board for two",
    short_name: "TwoDo",
    description: "A shared weekly to-do board for you and your accountability partner.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBFAF6",
    theme_color: "#FBFAF6",
    categories: ["productivity", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "This week", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Goals", url: "/goals", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
