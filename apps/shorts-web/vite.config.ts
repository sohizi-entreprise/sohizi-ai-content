import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import viteTsConfigPaths from "vite-tsconfig-paths"
import tailwindcss from "@tailwindcss/vite"
import { nitro } from "nitro/vite"
import type { Plugin } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(rootDir, "../..")
const uiDir = path.resolve(repoRoot, "packages/ui")
const uiV2Dir = path.resolve(repoRoot, "packages/ui-v2")
const accountDir = path.resolve(repoRoot, "packages/account")
const require = createRequire(import.meta.url)

const hyperframesCoreClient = path.resolve(
  path.dirname(require.resolve("@hyperframes/core/package.json")),
  "dist/core.types.js",
)

function stubHyperframesSsr(): Plugin {
  return {
    name: "stub-hyperframes-ssr",
    enforce: "pre",
    resolveId(id, _importer, options) {
      if (!options.ssr) return
      const bare = id.split("?")[0] ?? id
      if (
        bare === "@hyperframes/player" ||
        bare.startsWith("@hyperframes/player/") ||
        bare.includes("/node_modules/@hyperframes/player/")
      ) {
        return {
          id: `\0hf-ssr-stub:${id}`,
          syntheticNamedExports: true,
        }
      }
    },
    load(id) {
      if (!id.startsWith("\0hf-ssr-stub:")) return
      return `
        const noop = () => null;
        export default noop;
      `
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "")
  const apiUrl = env.API_URL || process.env.API_URL || "http://localhost:3030"

  return {
    resolve: {
      dedupe: ["react", "react-dom"],
      // Exact match: the player also imports subpaths such as /runtime-script.
      alias: [
        { find: /^@hyperframes\/core$/, replacement: hyperframesCoreClient },
      ],
    },
    server: {
      port: 3002,
      fs: {
        allow: [repoRoot, rootDir, uiDir, uiV2Dir, accountDir],
      },
      proxy: {
        "/api": {
          target: apiUrl,
          changeOrigin: true,
          xfwd: true,
          rewrite: (proxyPath) =>
            proxyPath.startsWith("/api/auth") ||
            proxyPath.startsWith("/api/inngest")
              ? proxyPath
              : proxyPath.replace(/^\/api/, "") || "/",
        },
      },
    },
    plugins: [
      stubHyperframesSsr(),
      nitro({
        routeRules: {
          "/api/auth": { proxy: `${apiUrl}/api/auth` },
          "/api/auth/**": { proxy: `${apiUrl}/api/auth/**` },
          "/api/inngest": { proxy: `${apiUrl}/api/inngest` },
          "/api/inngest/**": { proxy: `${apiUrl}/api/inngest/**` },
          "/api/**": { proxy: `${apiUrl}/**` },
        },
      }),
      viteTsConfigPaths({
        projects: ["./tsconfig.json"],
      }),
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
  }
})
