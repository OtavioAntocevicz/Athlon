/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        /* V3 Clube: madeira de quadra + linha dourada (cores da logo) */
        background: "#F3F2EF",
        ink: "#24160F",
        wood: {
          DEFAULT: "#4A2E20",
          dark: "#2E1C13",
        },
        primary: {
          DEFAULT: "#4A2E20",
          foreground: "#FFFFFF",
        },
        accent: {
          DEFAULT: "#E8B84A",
          foreground: "#2E1C13",
          strong: "#8A5A12",
        },
        destructive: "#C0392B",
        success: "#2E7D4F",
        info: "#2F64B8",
        muted: {
          DEFAULT: "#ECE8E3",
          foreground: "#6E625A",
        },
        card: "#FFFFFF",
        line: "#D8D2CB",
      },
      borderRadius: {
        lg: "14px",
        xl: "20px",
        "2xl": "24px",
        "3xl": "28px",
      },
      boxShadow: {
        brand: "0 1px 2px rgba(46, 28, 19, 0.08)",
        "brand-lg": "0 10px 24px -10px rgba(46, 28, 19, 0.45)",
        "brand-card": "0 1px 0 rgba(46, 28, 19, 0.05)",
        "brand-card-hover": "0 1px 0 rgba(46, 28, 19, 0.05)",
        dock: "0 10px 24px -10px rgba(46, 28, 19, 0.6)",
        sheet: "0 -12px 40px rgba(46, 28, 19, 0.25)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ['"Big Shoulders"', "Inter", "system-ui", "sans-serif"],
      },
      maxWidth: {
        mobile: "430px",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "logo-fill": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "58%": { clipPath: "inset(0 0 0 0)" },
          "72%": { clipPath: "inset(0 0 0 0)" },
          "100%": { clipPath: "inset(0 100% 0 0)" },
        },
        "logo-fill-once": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "100%": { clipPath: "inset(0 0 0 0)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.45s ease-out both",
        "fade-in": "fade-in 0.4s ease-out both",
        "logo-fill": "logo-fill 1.8s cubic-bezier(0.45, 0, 0.2, 1) infinite both",
        "logo-fill-once": "logo-fill-once 1.15s cubic-bezier(0.4, 0, 0.15, 1) both",
      },
    },
  },
  plugins: [],
};
