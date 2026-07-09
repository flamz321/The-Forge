/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        forge: {
          void: "#0a0c10",
          ink: "#12161f",
          moss: "#1a3a2a",
          fern: "#2d6a4f",
          rune: "#7b5ea7",
          ember: "#c45c26",
          gold: "#d4a017",
          mist: "#8fa3b8",
          bone: "#e8dcc8",
          blood: "#8b1e1e",
        },
      },
      fontFamily: {
        display: ['"Cinzel Decorative"', "Cinzel", "serif"],
        body: ['"Source Serif 4"', "Georgia", "serif"],
        ui: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        rune: "0 0 24px rgba(123, 94, 167, 0.35)",
        ember: "0 0 20px rgba(196, 92, 38, 0.4)",
      },
      backgroundImage: {
        "forge-radial":
          "radial-gradient(ellipse at 50% 20%, rgba(45,106,79,0.35), transparent 55%), radial-gradient(ellipse at 80% 80%, rgba(123,94,167,0.2), transparent 50%), linear-gradient(180deg, #0a0c10 0%, #12161f 50%, #0d1512 100%)",
        parchment:
          "linear-gradient(145deg, rgba(232,220,200,0.08), rgba(18,22,31,0.9))",
      },
      keyframes: {
        "fog-drift": {
          "0%, 100%": { transform: "translateX(0) translateY(0)" },
          "50%": { transform: "translateX(2%) translateY(-1%)" },
        },
        "rune-pulse": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        "ember-rise": {
          "0%": { transform: "translateY(0) scale(1)", opacity: "0.8" },
          "100%": { transform: "translateY(-40px) scale(0.4)", opacity: "0" },
        },
      },
      animation: {
        "fog-drift": "fog-drift 18s ease-in-out infinite",
        "rune-pulse": "rune-pulse 3.5s ease-in-out infinite",
        "ember-rise": "ember-rise 2.8s ease-out infinite",
      },
    },
  },
  plugins: [],
};
