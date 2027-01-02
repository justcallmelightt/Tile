import { defineConfig } from "vite";

// 기존 화면이 일반 스크립트로 불러 쓰도록 결과물을 루트에 만든다.
export default defineConfig({
  publicDir: false,
  build: {
    target: "es2020",
    outDir: ".",
    emptyOutDir: false,
    minify: false,
    lib: {
      entry: "src/timetable-model.ts",
      name: "TileTimetable",
      formats: ["iife"],
      fileName: () => "timetable-model.js"
    }
  }
});
