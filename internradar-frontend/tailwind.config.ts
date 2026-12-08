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
        // InternRadar V2 publication system (brief section 2)
        canvas: "#0C1019",
        surface: "#141B28",
        raised: "#1C2534",
        line: "rgba(243, 246, 252, 0.08)",
        "line-strong": "rgba(243, 246, 252, 0.16)",
        ink: "#F3F6FC",
        mist: "#AAB7CC",
        faint: "#828FA6",
        action: "#82B4FF",
        "action-ink": "#0A1424",
        deadline: "#F2BD71",
        ok: "#4CC38A",
        risk: "#F87171",
        // Preserved navigation tokens (headers keep their exact classes)
        "electric-blue": "#60A5FA",
        "soft-violet": "#C084FC",
        "border-glass": "rgba(243, 246, 252, 0.08)",
        "on-surface-variant": "#c2c6d8",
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
        "headline-lg": ["Geist", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
