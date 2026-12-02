import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Сборка библиотеки: dist/index.js. React, ra-core, Sloyka и роутер не вшиваются —
// их ставит проект пользователя (peerDependencies), поэтому у него одна копия каждого.
const external = [
  "react",
  "react-dom",
  "ra-core",
  "sloyka",
  "react-router",
  "react-router-dom",
  "@tanstack/react-query",
];

export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    sourcemap: true,
    rollupOptions: {
      external: (id) => external.some((p) => id === p || id.startsWith(`${p}/`)),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
  },
});
