import type { MetadataRoute } from "next";

// Az app leírása a kezdőképernyőre tételhez (iPhone-on csak így mennek a push értesítések).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Garas",
    short_name: "Garas",
    description: "Személyes pénzügyek: kiadások, keretek, megtakarítások, célok.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F3EF",
    theme_color: "#F3F3EF",
    lang: "hu",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
