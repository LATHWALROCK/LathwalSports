/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    fontFamily: {
      sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      inter: ["Inter", "system-ui", "sans-serif"],
      display: ["Inter", "system-ui", "sans-serif"],
      mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
    },
    extend: {
      screens: {
        xs: "480px",
      },
      colors: {
        obsidian: {
          bg: "#0f0f13",
          surface: "#1a1a24",
          surface2: "#22222e",
          drawer: "#14151e",
        },
        studio: {
          accent: "#7c3aed",
          "accent-dim": "rgba(124, 58, 237, 0.18)",
          psn: "#0070d1",
        },
        shelf: {
          played: "#16a34a",
          wishlist: "#d97706",
          bought: "#0891b2",
          multi: "#a855f7",
        },
      },
      borderRadius: {
        studio: "10px",
        "studio-lg": "14px",
      },
      maxWidth: {
        studio: "1200px",
      },
    },
  },
  plugins: [],
};
