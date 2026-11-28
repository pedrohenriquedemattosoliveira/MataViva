import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    host: true, // escuta em 0.0.0.0, acessível de outros dispositivos (ex: celular via ZeroTier)
  },
});
