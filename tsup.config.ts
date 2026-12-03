import { defineConfig } from "tsup";

export default defineConfig({
  clean: true,
  minify: false,
  bundle: true,
  entry: ["src/main.ts"],
  format: ["esm"],
  sourcemap: true,
  target: "esnext",
  outDir: "dist",
});
