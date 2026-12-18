import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DataSport",
    short_name: "DataSport",
    description:
      "Performance endurance 3 zones, suivi métabolique DEJ, plans GPX et Coach IA.",
    start_url: "/",
    display: "standalone",
    background_color: "#060709",
    theme_color: "#060709",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/datasport-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/datasport-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/datasport-ios-180.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
