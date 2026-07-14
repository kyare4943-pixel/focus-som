/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6366F1",
          50: "#EEF2FF",
          100: "#E0E7FF",
          200: "#C7D2FE",
          300: "#A5B4FC",
          400: "#818CF8",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
        },
        accent: {
          DEFAULT: "#8B5CF6",
          400: "#A78BFA",
          600: "#7C3AED",
        },
        canvas: {
          light: "#F6F7FB",
          dark: "#0B0E1A",
        },
        card: {
          light: "#FFFFFF",
          dark: "#151A2E",
        },
        line: {
          light: "#E8EAF2",
          dark: "#232A45",
        },
        ink: {
          DEFAULT: "#0F172A",
          soft: "#475569",
          faint: "#94A3B8",
          invert: "#F8FAFC",
          softDark: "#A6B0CF",
          faintDark: "#5C6684",
        },
        success: "#10B981",
        warning: "#F59E0B",
        danger: "#F43F5E",
      },
      borderRadius: {
        "2.5xl": "20px",
        "3.5xl": "28px",
      },
      fontSize: {
        "timer": ["64px", { lineHeight: "72px", fontWeight: "200" }],
      },
    },
  },
  plugins: [],
};
