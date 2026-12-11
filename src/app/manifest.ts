import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Contact Book 2.0",
    short_name: "Contact Book",
    description: "A private, modern contact manager for the people who matter.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f0",
    theme_color: "#e0a800",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/logo-mark.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
