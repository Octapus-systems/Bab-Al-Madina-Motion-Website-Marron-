import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

// On Vercel, Nitro emits .vercel/output (Build Output API). Locally / for the
// Lambda bundle we keep the plain dist/ output.
const onVercel = !!process.env.VERCEL;

export default defineConfig(({ command, mode }) => {
  if (command === "serve") {
    const env = loadEnv(mode, process.cwd(), ["ADMIN_API_ORIGIN", "WEBSITE_API_KEY"]);
    process.env.ADMIN_API_ORIGIN ??= env.ADMIN_API_ORIGIN || "http://127.0.0.1:5175";
    process.env.WEBSITE_API_KEY ??= env.WEBSITE_API_KEY || "";
  }

  return {
    plugins: [
      tsConfigPaths(),
      tailwindcss(),
      tanstackStart({
        server: { entry: "server" },
      }),
      ...(onVercel ? [nitro({ preset: "vercel" })] : []),
      viteReact(),
    ],
  };
});
