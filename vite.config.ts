import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default ({ mode }: { mode: string }) => ({
  plugins: [tailwind(), ...(mode === "portable" ? [viteSingleFile()] : [])],
  server: { port: 1420, strictPort: true },
  build: { outDir: mode === "portable" ? "portable" : "dist" },
});
