import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#07080d",
          900: "#0b0d14",
          850: "#0f121b",
          800: "#141824",
          700: "#1c2233",
          600: "#262e44",
          500: "#38425e",
        },
        mist: {
          100: "#eef1f8",
          300: "#b9c1d6",
          500: "#8791aa",
        },
        violet: {
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
        },
        mint: {
          400: "#34d399",
          500: "#10b981",
        },
        amber: {
          400: "#fbbf24",
        },
        rose: {
          400: "#fb7185",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 24px 60px -32px rgba(0,0,0,0.9)",
        glow: "0 0 0 1px rgba(139,92,246,0.35), 0 18px 60px -24px rgba(139,92,246,0.55)",
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(circle at 20% -10%, rgba(124,58,237,0.22), transparent 45%), radial-gradient(circle at 85% 0%, rgba(16,185,129,0.14), transparent 40%)",
      },
    },
  },
  plugins: [],
};

export default config;
