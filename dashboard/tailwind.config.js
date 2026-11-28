/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        alerta: "#ef4444",
        cotia: "#22c55e",
        ambar: "#f59e0b",
        fundo: {
          900: "#0a1412",
          950: "#05080a",
        },
      },
      fontFamily: {
        sans: ["Fira Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Fira Code", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glass: "0 8px 28px -10px rgba(0,0,0,0.5), inset 0 1px 0 0 rgba(255,255,255,0.05)",
        glow: "0 0 18px -2px rgba(34,197,94,0.4)",
        "glow-alerta": "0 0 18px -2px rgba(239,68,68,0.45)",
      },
    },
  },
  plugins: [],
};
