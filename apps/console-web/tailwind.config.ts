import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-space-grotesk)", "Inter", "system-ui", "sans-serif"],
        body: ["var(--font-inter)", "var(--font-space-grotesk)", "system-ui", "sans-serif"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        canvas: "var(--canvas)",
        ink: {
          DEFAULT: "var(--ink)",
          2: "var(--ink-2)",
          3: "var(--ink-3)",
        },
        line: "var(--line)",
        blue: {
          DEFAULT: "var(--blue)",
          deep: "var(--blue-deep)",
          light: "var(--blue-light)",
        },
        amber: "var(--amber)",
        ok: "var(--ok)",
        err: "var(--err)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "1rem",
        sm: "0.75rem",
        xl: "1.75rem",
        "2xl": "2.25rem",
        "3xl": "2.25rem",
      },
      boxShadow: {
        editorial: "var(--shadow-card)",
        press: "0 6px 0 var(--blue-deep)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config
