import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ucuenca: {
          navy: "#002856",
          blue: "#004B93",
          red: "#C8102E",
          gold: "#E5A823",
        },
      },
    },
  },
  plugins: [],
};

export default config;
