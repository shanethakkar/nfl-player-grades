import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-archivo)", "system-ui", "sans-serif"] },
      colors: {
        page: "#0a0a0a",
        surface: "#141414",
        raised: "#1f1f1f",
        line: "rgb(255 255 255 / 0.09)",
        ink: "#f4f4f2",
        soft: "#b3b3af",
        dim: "#8c8c88",
        // The logo's green, also the top grade colour. On the page, green means
        // a good grade, so don't use it for buttons or links.
        brand: "#34d399",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.23, 1, 0.32, 1)",
        "in-out": "cubic-bezier(0.77, 0, 0.175, 1)",
      },
    },
  },
};

export default config;
