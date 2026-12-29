import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Seto",
    short_name: "Seto",
    description: "Your tasks, calendar and savings in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#1D1B4F",
    theme_color: "#1D1B4F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
