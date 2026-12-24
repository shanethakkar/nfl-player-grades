import type { MetadataRoute } from "next";

/** The name, colours and icon used when the site is saved to a phone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NFL Player Grades",
    short_name: "NFL Grades",
    start_url: "/",
    display: "browser",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [192, 512].map((size) => ({
      src: `/icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
