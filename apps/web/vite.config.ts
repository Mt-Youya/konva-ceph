import { extname } from "node:path"
import { fileURLToPath, URL } from "node:url"

import babel from "@rolldown/plugin-babel"
import tailwindcss from "@tailwindcss/vite"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { shipmap } from "./plugins/shipmap/index.ts"

const modelExts = new Set([".gltf", ".glb", ".obj", "mtl", ".fbx", ".stl", ".vtp", ".vtk", ".ply", ".xyz"])
const cssExts = new Set([".css", ".less", ".scss", "sass", ".stylus"])

const cdnPackages = [
  { name: "react", subpaths: ["jsx-runtime", "jsx-dev-runtime", "compiler-runtime"] },
  { name: "react-dom", subpaths: ["client"] },
  { name: "zustand", query: "?external=react,react-dom" },
  { name: "konva", mapSubpathPrefix: true },
  { name: "react-konva", query: "?external=react,react-dom,konva" },
  { name: "react-konva-utils", query: "?external=react,react-dom,konva,react-konva" },
  { name: "use-image", query: "?external=react" },
  { name: "axios" },
  { name: "jszip" },
  { name: "@tanstack/react-router", query: "?external=react,react-dom" },
  {
    name: "@base-ui/react",
    resolveFrom: "../../packages/ui",
    query: "?external=react,react-dom",
    subpaths: [
      "alert-dialog",
      "avatar",
      "button",
      "dialog",
      "menu",
      "progress",
      "select",
      "separator",
      "slider",
      "toast",
      "tooltip",
    ],
  },
  { name: "lucide-react", resolveFrom: "../../packages/ui", query: "?external=react" },
]

export default defineConfig({
  plugins: [
    tailwindcss(),
    babel({
      presets: [reactCompilerPreset()],
    }),
    react(),
    shipmap.vite({
      packages: cdnPackages,
      cdnBase: "https://esm.sh",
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
        codeSplitting: {
          groups: [
            {
              name: "algorithms",
              test: /packages[/\\]algorithms[/\\]/,
              priority: 10,
            },
            {
              name: "explainer",
              test: /packages[/\\]explainer[/\\]/,
              priority: 9,
            },
          ],
        },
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
