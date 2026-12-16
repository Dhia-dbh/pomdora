import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// The online server's address and publishable key, from .env.local or the
// host (Vercel). Only these two reach the browser: never a secret key.
const ONLINE_VARS = ["SUPABASE_URL", "SUPABASE_ANON_KEY"];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ONLINE_VARS);
  return {
    base: "./",
    define: Object.fromEntries(
      ONLINE_VARS.map((name) => [
        `import.meta.env.${name}`,
        JSON.stringify(env[name] ?? ""),
      ]),
    ),
    plugins: [tailwindcss(), svelte()],
    resolve: {
      alias: { $lib: fileURLToPath(new URL("./src/lib", import.meta.url)) },
      // Tests run Svelte's browser build, so runes stay reactive
      ...(process.env.VITEST && { conditions: ["browser"] }),
    },
    test: {
      environment: "jsdom",
      include: ["tests/**/*.test.ts"],
      setupFiles: ["tests/setup.ts"],
    },
  };
});
