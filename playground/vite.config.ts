import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Демо-проект: «sloyka-admin» берётся прямо из ../src, правки видны сразу.
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: {
      "sloyka-admin": fileURLToPath(new URL("../src/index.ts", import.meta.url)),
    },
  },
  server: { port: 5173, strictPort: true },
  build: { outDir: "../dist-playground", emptyOutDir: true },
});
