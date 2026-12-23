import { extname } from "node:path"
import { fileURLToPath, URL } from "node:url"

import babel from "@rolldown/plugin-babel"
import tailwindcss from "@tailwindcss/vite"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { cdnImportMap } from "./plugins/vite-plugin-cdn-importmap.ts"

const modelExts = new Set([".gltf", ".glb", ".obj", "mtl", ".fbx", ".stl", ".vtp", ".vtk", ".ply", ".xyz"])
const cssExts = new Set([".css", ".less", ".scss", "sass", ".stylus"])

const cdnPackages = [
  { name: "react", subpaths: ["jsx-runtime", "jsx-dev-runtime"] },
  { name: "react-dom", subpaths: ["client"] },
  { name: "zustand" },
  { name: "konva" },
  { name: "axios" },
  { name: "jszip" },
  { name: "@tanstack/react-router" },
]

const REACT_PEER_EXTERNALS = new Set(["zustand", "@tanstack/react-router"])

export default defineConfig({
  plugins: [
    tailwindcss(),
    babel({
      presets: [reactCompilerPreset()],
    }),
    react(),
    cdnImportMap({
      packages: cdnPackages,
      cdnBase: "https://esm.sh",
      resolveQuery: (pkg) => (REACT_PEER_EXTERNALS.has(pkg.name) ? "?external=react,react-dom" : ""),
      preload: true,
    }),
  ],
  server: {
    open: true,
    port: 8080,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        chunkFileNames: "assets/js/[name]-[hash].js",
        entryFileNames: "assets/js/[name].[hash].js",
        assetFileNames: (chunkInfo) => {
          const ext = extname(chunkInfo.name ?? "")

          if (cssExts.has(ext)) {
            return "assets/css/[name].[hash].[ext]"
          }

          if (modelExts.has(ext)) {
            return "assets/model/[name].[hash].[ext]"
          }

          return "assets/images/[name].[hash].[ext]"
        },
      },
    },
    minify: true,
    cssCodeSplit: true,
    assetsInlineLimit: 1024 * 5,
    emptyOutDir: true,
  },
})
