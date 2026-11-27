import type { MetadataRoute } from "next";

// يسمح بتثبيت الموقع على شاشة الموبايل كتطبيق
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "رعاية — متابعة المرضى المزمنين",
    short_name: "رعاية",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#f4f7f6",
    theme_color: "#0d9488",
    icons: [
      { src: "/abjad-192.png", sizes: "192x192", type: "image/png" },
      { src: "/abjad-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

