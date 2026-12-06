import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Obsidian Flux additions
        "electric-blue": "#60A5FA",
        "soft-violet": "#C084FC",
        "accent-amber": "#FBBF24",
        "surface-charcoal": "#0B0B0C",
        "border-glass": "rgba(255, 255, 255, 0.08)",
        "surface-container": "#171c41",
        "surface-container-low": "#13183d",
        "surface-container-high": "#22274c",
        "surface-container-highest": "#2d3258",
        "surface-container-lowest": "#05092f",
        "on-surface": "#dfe0ff",
        "on-surface-variant": "#c2c6d8",
        "tertiary-container": "#270048",
        "secondary-container": "#2d3ea4",
        "on-secondary-container": "#a9b3ff",
        "primary-container": "#006eff",
        "on-primary-container": "#000416",
        "tertiary": "#ffa9fc",
      },
      spacing: {
        gutter: "24px",
        unit: "4px",
        "margin-mobile": "20px",
        "margin-desktop": "64px",
        "max-width": "1440px",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        "hero-display": ["Geist", "sans-serif"],
        "body-md": ["Inter", "sans-serif"],
        "headline-lg": ["Geist", "sans-serif"],
        "label-mono": ["JetBrains Mono", "monospace"],
        "body-lg": ["Inter", "sans-serif"],
        "hero-display-mobile": ["Geist", "sans-serif"],
        "headline-md": ["Geist", "sans-serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in-out",
        "slide-up": "slideUp 0.4s ease-out",
        "pulse-slow": "pulse 3s infinite",
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: { from: { transform: "translateY(20px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
      },
    },
  },
  plugins: [],
};

export default config;
