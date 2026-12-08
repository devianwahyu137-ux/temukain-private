import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Temu Kain — Sistem Pengelolaan Usaha",
    short_name: "Temu Kain",
    description: "Sistem pengelolaan usaha internal Temu Kain (Batik · Lurik · Jahit)",
    start_url: "/",
    display: "standalone",
    background_color: "#F3EBDD",
    theme_color: "#293E35",
    lang: "id",
  };
}
