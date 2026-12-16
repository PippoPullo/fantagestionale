import type { MetadataRoute } from "next";

// display "browser": l'icona sulla schermata Home apre il sito nel browser normale,
// così usa lo stesso login (su iPhone un'app "standalone" avrebbe cookie separati e chiederebbe di rientrare).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FantaBrucone · Fanta a Contratti",
    short_name: "FantaBrucone",
    description: "Rose, contratti, stipendi e classifica della lega",
    start_url: "/",
    display: "browser",
    background_color: "#0f172a",
    theme_color: "#0f172a",
    lang: "it",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
