import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true, // escuta em 0.0.0.0, acessível de outros dispositivos (ex: celular via ZeroTier)
  },
});
