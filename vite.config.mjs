import { defineConfig } from "vite";

// 기존 화면이 일반 스크립트로 불러 쓰도록 src의 파일을 하나씩 루트에 만든다.
const entries = {
  "timetable-model": { file: "src/timetable-model.ts", name: "TileTimetable", minify: false },
  feedback: { file: "src/feedback.tsx", name: "TileFeedback", minify: true }
};

export default defineConfig(({ mode }) => {
  const entry = entries[mode];
  if (!entry) throw new Error(`--mode에 ${Object.keys(entries).join(", ")} 중 하나를 넣어 주세요.`);
  return {
    publicDir: false,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      target: "es2020",
      outDir: ".",
      emptyOutDir: false,
      minify: entry.minify,
      lib: { entry: entry.file, name: entry.name, formats: ["iife"], fileName: () => `${mode}.js` }
    }
  };
});
