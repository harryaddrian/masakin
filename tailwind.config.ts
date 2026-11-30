import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      boxShadow: {
        clay: "inset 6px 6px 12px rgb(255 255 255 / 0.75), inset -6px -6px 12px rgb(163 177 198 / 0.35)",
        "clay-card":
          "inset 6px 6px 12px rgb(255 255 255 / 0.75), inset -6px -6px 12px rgb(163 177 198 / 0.3), 8px 8px 16px rgb(163 177 198 / 0.25)",
        "clay-pressed":
          "inset 4px 4px 8px rgb(163 177 198 / 0.35), inset -4px -4px 8px rgb(255 255 255 / 0.75)",
      },
    },
  },
  plugins: [],
};

export default config;
